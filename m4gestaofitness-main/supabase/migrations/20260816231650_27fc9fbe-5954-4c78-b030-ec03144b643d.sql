CREATE OR REPLACE FUNCTION public.substituir_parcelas(_financiamento_id uuid, _parcelas jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_unit text;
  v_count integer;
BEGIN
  SELECT unit_id INTO v_unit FROM public.financiamentos WHERE id = _financiamento_id;
  IF v_unit IS NULL THEN
    RAISE EXCEPTION 'contrato não encontrado';
  END IF;

  IF NOT (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role)
          AND public.can_access_unit(auth.uid(), v_unit))
    )
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _parcelas IS NULL OR jsonb_typeof(_parcelas) <> 'array' OR jsonb_array_length(_parcelas) = 0 THEN
    RAISE EXCEPTION 'cronograma vazio — troca recusada';
  END IF;

  DELETE FROM public.financiamento_parcelas WHERE financiamento_id = _financiamento_id;

  INSERT INTO public.financiamento_parcelas (
    financiamento_id, nro, vencimento, amortizacao, encargos_remuneratorios,
    valor_parcela, encargos_moratorios, desconto_juros, saldo_atual,
    status, data_pagamento, total_pago
  )
  SELECT _financiamento_id,
         (x->>'nro')::int,
         (x->>'vencimento')::date,
         (x->>'amortizacao')::numeric,
         (x->>'encargos_remuneratorios')::numeric,
         (x->>'valor_parcela')::numeric,
         COALESCE((x->>'encargos_moratorios')::numeric, 0),
         COALESCE((x->>'desconto_juros')::numeric, 0),
         COALESCE((x->>'saldo_atual')::numeric, 0),
         x->>'status',
         NULLIF(x->>'data_pagamento','')::date,
         NULLIF(x->>'total_pago','')::numeric
    FROM jsonb_array_elements(_parcelas) AS x;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.substituir_parcelas(uuid, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.substituir_parcelas(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.substituir_parcelas(uuid, jsonb) TO service_role;

DROP POLICY IF EXISTS "fin docs select" ON storage.objects;
CREATE POLICY "fin docs select" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'financiamentos'
  AND public.is_approved(auth.uid())
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (public.has_role(auth.uid(), 'manager'::public.app_role)
        AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]))
  )
);

DROP POLICY IF EXISTS "fin docs insert" ON storage.objects;
CREATE POLICY "fin docs insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'financiamentos'
  AND public.is_approved(auth.uid())
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (public.has_role(auth.uid(), 'manager'::public.app_role)
        AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]))
  )
);