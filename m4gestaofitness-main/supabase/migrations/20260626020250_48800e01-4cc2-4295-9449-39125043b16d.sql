CREATE TABLE public.extras (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('locacao','investimento','financiamento')),
  label text NOT NULL,
  row_id text NOT NULL,
  monthly_value numeric NOT NULL DEFAULT 0,
  start_year integer NOT NULL,
  start_month integer NOT NULL CHECK (start_month BETWEEN 0 AND 11),
  end_year integer,
  end_month integer CHECK (end_month BETWEEN 0 AND 11),
  installments_total integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX extras_unit_idx ON public.extras(unit_id);
CREATE INDEX extras_kind_idx ON public.extras(kind);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.extras TO authenticated;
GRANT ALL ON public.extras TO service_role;

ALTER TABLE public.extras ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users read extras"
  ON public.extras FOR SELECT TO authenticated USING (true);

CREATE POLICY "Managers and admins write extras"
  ON public.extras FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role));

CREATE OR REPLACE FUNCTION public.tg_extras_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER extras_set_updated_at
  BEFORE UPDATE ON public.extras
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();