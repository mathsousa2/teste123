ALTER TABLE public.financiamento_amortizacoes ADD COLUMN IF NOT EXISTS lote_id uuid;
CREATE INDEX IF NOT EXISTS idx_financiamento_amortizacoes_lote ON public.financiamento_amortizacoes (lote_id) WHERE lote_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.registrar_amortizacao_lote(_data_pagamento date, _itens jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_lote uuid := gen_random_uuid();
  it jsonb;
  v_fin uuid;
  v_ids uuid[];
  v_saldo numeric;
  v_ultimo date;
  v_count int;
BEGIN
  IF _itens IS NULL OR jsonb_array_length(_itens) = 0 THEN
    RAISE EXCEPTION 'nenhum contrato no lote';
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(_itens) LOOP
    v_fin := (it->>'financiamento_id')::uuid;
    v_ids := COALESCE(ARRAY(SELECT jsonb_array_elements_text(it->'parcela_ids')::uuid), ARRAY[]::uuid[]);
    v_saldo := NULLIF(it->>'saldo_devedor_apos','')::numeric;
    v_ultimo := NULLIF(it->>'novo_ultimo_vencimento','')::date;

    IF (it->>'valor_pago')::numeric <= 0 THEN
      RAISE EXCEPTION 'valor inválido para o contrato %', v_fin;
    END IF;

    IF array_length(v_ids, 1) IS NOT NULL THEN
      UPDATE public.financiamento_parcelas
         SET status = 'quitada_antecipado', data_pagamento = _data_pagamento
       WHERE financiamento_id = v_fin AND id = ANY(v_ids);
      GET DIAGNOSTICS v_count = ROW_COUNT;
      IF v_count <> array_length(v_ids, 1) THEN
        RAISE EXCEPTION 'parcelas do contrato % não puderam ser atualizadas', v_fin;
      END IF;
    END IF;

    INSERT INTO public.financiamento_amortizacoes (
      financiamento_id, data_pagamento, valor_pago, modalidade, parcelas_quitadas,
      desconto_juros_obtido, saldo_devedor_apos, notes, created_by, lote_id
    ) VALUES (
      v_fin, _data_pagamento, (it->>'valor_pago')::numeric, 'reducao_prazo',
      COALESCE((it->>'parcelas_quitadas')::int, 0),
      COALESCE((it->>'desconto_juros_obtido')::numeric, 0),
      v_saldo, NULLIF(it->>'notes',''), auth.uid(), v_lote
    );

    UPDATE public.financiamentos
       SET saldo_devedor = COALESCE(v_saldo, saldo_devedor),
           saldo_devedor_em = _data_pagamento,
           data_ultimo_vencimento = COALESCE(v_ultimo, data_ultimo_vencimento),
           updated_by = auth.uid()
     WHERE id = v_fin;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count <> 1 THEN
      RAISE EXCEPTION 'contrato % não encontrado ou sem permissão', v_fin;
    END IF;
  END LOOP;

  RETURN v_lote;
END $$;

GRANT EXECUTE ON FUNCTION public.registrar_amortizacao_lote(date, jsonb) TO authenticated;