CREATE TABLE public.financiamento_amortizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  financiamento_id uuid NOT NULL REFERENCES public.financiamentos(id) ON DELETE CASCADE,
  data_pagamento date NOT NULL,
  valor_pago numeric NOT NULL CHECK (valor_pago > 0),
  modalidade text NOT NULL DEFAULT 'reducao_prazo' CHECK (modalidade IN ('reducao_prazo','reducao_parcela')),
  parcelas_quitadas int NOT NULL DEFAULT 0,
  desconto_juros_obtido numeric NOT NULL DEFAULT 0,
  saldo_devedor_apos numeric,
  comprovante_url text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX financiamento_amortizacoes_fin_data_idx
  ON public.financiamento_amortizacoes (financiamento_id, data_pagamento);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.financiamento_amortizacoes TO authenticated;
GRANT ALL ON public.financiamento_amortizacoes TO service_role;

ALTER TABLE public.financiamento_amortizacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY financiamento_amortizacoes_read
  ON public.financiamento_amortizacoes FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.financiamentos f
     WHERE f.id = financiamento_amortizacoes.financiamento_id
       AND public.is_approved(auth.uid())
       AND (public.has_role(auth.uid(), 'admin'::public.app_role)
            OR ((public.has_role(auth.uid(), 'manager'::public.app_role)
                 OR public.has_role(auth.uid(), 'viewer'::public.app_role))
                AND public.can_access_unit(auth.uid(), f.unit_id)))
  ));

CREATE POLICY financiamento_amortizacoes_write
  ON public.financiamento_amortizacoes FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.financiamentos f
     WHERE f.id = financiamento_amortizacoes.financiamento_id
       AND public.is_approved(auth.uid())
       AND (public.has_role(auth.uid(), 'admin'::public.app_role)
            OR (public.has_role(auth.uid(), 'manager'::public.app_role)
                AND public.can_access_unit(auth.uid(), f.unit_id)))
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.financiamentos f
     WHERE f.id = financiamento_amortizacoes.financiamento_id
       AND public.is_approved(auth.uid())
       AND (public.has_role(auth.uid(), 'admin'::public.app_role)
            OR (public.has_role(auth.uid(), 'manager'::public.app_role)
                AND public.can_access_unit(auth.uid(), f.unit_id)))
  ));

CREATE TRIGGER financiamento_amortizacoes_updated_at
  BEFORE UPDATE ON public.financiamento_amortizacoes
  FOR EACH ROW EXECUTE FUNCTION public.proj_set_updated_at();

ALTER TABLE public.financiamento_parcelas
  ADD CONSTRAINT financiamento_parcelas_status_check
  CHECK (status IN ('paga','a_pagar','paga_parcial','quitada_antecipado'));