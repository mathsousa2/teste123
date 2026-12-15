CREATE TABLE public.financiamento_planos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  modo text NOT NULL DEFAULT 'valor_fixo' CHECK (modo IN ('valor_fixo','teto_saida','escalonado')),
  valor_mensal numeric NOT NULL DEFAULT 0,
  teto_mensal numeric NOT NULL DEFAULT 0,
  faixas jsonb NOT NULL DEFAULT '[]'::jsonb,
  aportes jsonb NOT NULL DEFAULT '[]'::jsonb,
  estrategia text NOT NULL DEFAULT 'maior_desconto' CHECK (estrategia IN ('maior_desconto','mais_distante','maior_taxa','menor_saldo')),
  reinvestir boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  definido_por uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  encerrado_em timestamptz
);

CREATE UNIQUE INDEX financiamento_planos_um_ativo_por_unidade
  ON public.financiamento_planos (unit_id) WHERE ativo;
CREATE INDEX financiamento_planos_unit_idx ON public.financiamento_planos (unit_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.financiamento_planos TO authenticated;
GRANT ALL ON public.financiamento_planos TO service_role;

ALTER TABLE public.financiamento_planos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "financiamento_planos read" ON public.financiamento_planos
FOR SELECT TO authenticated
USING (
  has_finance_access(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR can_access_unit(auth.uid(), unit_id))
);

CREATE POLICY "financiamento_planos write" ON public.financiamento_planos
FOR ALL TO authenticated
USING (
  has_finance_access(auth.uid())
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))
  )
)
WITH CHECK (
  has_finance_access(auth.uid())
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))
  )
);