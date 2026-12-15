
-- 1) Histórico de reajustes de aluguel
CREATE TABLE public.lease_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  extra_id uuid NOT NULL REFERENCES public.extras(id) ON DELETE CASCADE,
  effective_year integer NOT NULL,
  effective_month integer NOT NULL,
  new_value numeric NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lease_adjustments TO authenticated;
GRANT ALL ON public.lease_adjustments TO service_role;
ALTER TABLE public.lease_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read lease_adjustments"
  ON public.lease_adjustments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers and admins write lease_adjustments"
  ON public.lease_adjustments FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- 2) Metadados ricos em extras (rateio de investimento, params de financiamento Price/SAC, categoria)
ALTER TABLE public.extras
  ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS category text;

-- 3) Helper para apagar todos os dados financeiros (apenas admin) — usado por "Apagar tudo"
CREATE OR REPLACE FUNCTION public.wipe_finance_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.lease_adjustments;
  DELETE FROM public.extras;
  DELETE FROM public.monthly_entries;
END;
$$;
REVOKE ALL ON FUNCTION public.wipe_finance_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wipe_finance_data() TO authenticated;
