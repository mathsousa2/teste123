CREATE TABLE IF NOT EXISTS public.evo_sales_dump (
  id bigserial primary key,
  unit_id text,
  id_receivable bigint,
  payer_name text,
  payer_type text,
  amount numeric,
  amount_paid numeric,
  sale_date timestamptz,
  competence_date timestamptz,
  registration_date timestamptz,
  due_date timestamptz,
  receiving_date timestamptz,
  payment_type text,
  status text,
  dumped_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_sales_dump TO authenticated;
GRANT ALL ON public.evo_sales_dump TO service_role;
ALTER TABLE public.evo_sales_dump ENABLE ROW LEVEL SECURITY;
CREATE POLICY "evo_sales_dump admin" ON public.evo_sales_dump FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.is_approved(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role));