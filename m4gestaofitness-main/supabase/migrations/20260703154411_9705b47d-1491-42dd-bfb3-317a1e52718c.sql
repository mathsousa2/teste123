CREATE TABLE IF NOT EXISTS public.evo_deposit_dump (
  id bigserial PRIMARY KEY,
  unit_id text,
  id_receivable bigint,
  payer_name text,
  amount numeric,
  amount_paid numeric,
  registration_date timestamptz,
  due_date timestamptz,
  receiving_date timestamptz,
  competence_date timestamptz,
  description text,
  source text,
  bank_account text,
  payment_type text,
  status text,
  dumped_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.evo_deposit_dump TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.evo_deposit_dump_id_seq TO authenticated;
GRANT ALL ON public.evo_deposit_dump TO service_role;
GRANT ALL ON SEQUENCE public.evo_deposit_dump_id_seq TO service_role;

ALTER TABLE public.evo_deposit_dump ENABLE ROW LEVEL SECURITY;

CREATE POLICY "evo_dump admin" ON public.evo_deposit_dump
  FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.is_approved(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role));