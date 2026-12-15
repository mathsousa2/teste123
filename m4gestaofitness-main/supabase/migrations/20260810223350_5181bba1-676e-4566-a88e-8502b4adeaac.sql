CREATE TABLE public.financiamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  titular text NOT NULL,
  banco text NOT NULL DEFAULT 'Santander',
  nro_contrato text NOT NULL,
  modalidade text,
  conta_debito text,
  agencia text,
  data_contratacao date,
  data_liberacao date,
  data_ultimo_vencimento date,
  prazo_meses int NOT NULL,
  valor_liberado numeric NOT NULL,
  valor_iof numeric NOT NULL DEFAULT 0,
  valor_tac numeric NOT NULL DEFAULT 0,
  premio_seguro numeric NOT NULL DEFAULT 0,
  juros_ajuste_carencia numeric NOT NULL DEFAULT 0,
  valor_financiado numeric NOT NULL,
  taxa_am numeric,
  taxa_aa numeric,
  cet_am numeric,
  cet_aa numeric,
  saldo_devedor numeric,
  saldo_devedor_em date,
  status text NOT NULL DEFAULT 'ativo',
  notes text,
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  UNIQUE (banco, nro_contrato)
);

CREATE TABLE public.financiamento_parcelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  financiamento_id uuid NOT NULL REFERENCES public.financiamentos(id) ON DELETE CASCADE,
  nro int NOT NULL,
  vencimento date NOT NULL,
  amortizacao numeric NOT NULL DEFAULT 0,
  encargos_remuneratorios numeric NOT NULL DEFAULT 0,
  valor_parcela numeric NOT NULL,
  encargos_moratorios numeric NOT NULL DEFAULT 0,
  desconto_juros numeric NOT NULL DEFAULT 0,
  saldo_atual numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'a_pagar',
  data_pagamento date,
  total_pago numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (financiamento_id, nro)
);

CREATE INDEX financiamento_parcelas_fin_venc_idx ON public.financiamento_parcelas (financiamento_id, vencimento);
CREATE INDEX financiamentos_unit_idx ON public.financiamentos (unit_id);

COMMENT ON COLUMN public.financiamento_parcelas.vencimento IS 'Data real (date). ATENCAO: diferente de monthly_entries/extras, onde o mes e 0-indexed (janeiro=0). Ao cruzar com o resto do app, converta explicitamente: month_0indexed = EXTRACT(MONTH FROM vencimento) - 1.';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.financiamentos TO authenticated;
GRANT ALL ON public.financiamentos TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financiamento_parcelas TO authenticated;
GRANT ALL ON public.financiamento_parcelas TO service_role;

ALTER TABLE public.financiamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financiamento_parcelas ENABLE ROW LEVEL SECURITY;

CREATE POLICY financiamentos_read ON public.financiamentos FOR SELECT TO authenticated
USING (is_approved(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role)) AND can_access_unit(auth.uid(), unit_id))));

CREATE POLICY financiamentos_write ON public.financiamentos FOR ALL TO authenticated
USING (is_approved(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))))
WITH CHECK (is_approved(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))));

CREATE POLICY financiamento_parcelas_read ON public.financiamento_parcelas FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.financiamentos f WHERE f.id = financiamento_id
  AND is_approved(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role)) AND can_access_unit(auth.uid(), f.unit_id)))));

CREATE POLICY financiamento_parcelas_write ON public.financiamento_parcelas FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.financiamentos f WHERE f.id = financiamento_id
  AND is_approved(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), f.unit_id)))))
WITH CHECK (EXISTS (SELECT 1 FROM public.financiamentos f WHERE f.id = financiamento_id
  AND is_approved(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), f.unit_id)))));

CREATE TRIGGER financiamentos_updated_at BEFORE UPDATE ON public.financiamentos
FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();

CREATE TRIGGER financiamento_parcelas_updated_at BEFORE UPDATE ON public.financiamento_parcelas
FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();