ALTER TABLE public.financiamentos
  ADD COLUMN IF NOT EXISTS cronograma_importado_em timestamptz;

CREATE TABLE IF NOT EXISTS public.amortizacao_metas (
  unit_id text PRIMARY KEY REFERENCES public.units(id) ON DELETE CASCADE,
  valor_mensal numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.amortizacao_metas TO authenticated;
GRANT ALL ON public.amortizacao_metas TO service_role;

ALTER TABLE public.amortizacao_metas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "amortizacao_metas read" ON public.amortizacao_metas
  FOR SELECT TO authenticated
  USING (
    public.has_finance_access(auth.uid())
    AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.can_access_unit(auth.uid(), unit_id))
  );

CREATE POLICY "amortizacao_metas write" ON public.amortizacao_metas
  FOR ALL TO authenticated
  USING (
    public.has_finance_access(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  )
  WITH CHECK (
    public.has_finance_access(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  );

CREATE TRIGGER amortizacao_metas_updated_at
  BEFORE UPDATE ON public.amortizacao_metas
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();