
-- Status enum for machine instances
DO $$ BEGIN
  CREATE TYPE public.care_machine_status AS ENUM ('ok','manutencao','parado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Units
CREATE TABLE IF NOT EXISTS public.care_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_units TO authenticated;
GRANT ALL ON public.care_units TO service_role;
ALTER TABLE public.care_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_units read approved" ON public.care_units FOR SELECT
  USING (is_approved(auth.uid()));
CREATE POLICY "care_units write admin/manager" ON public.care_units FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role));
CREATE TRIGGER care_units_updated_at BEFORE UPDATE ON public.care_units
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();

-- Machines (physical instances)
CREATE TABLE IF NOT EXISTS public.care_machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.care_products(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.care_units(id) ON DELETE RESTRICT,
  seq_number integer NOT NULL,
  serial_number text,
  color text,
  status public.care_machine_status NOT NULL DEFAULT 'ok',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, seq_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_machines TO authenticated;
GRANT ALL ON public.care_machines TO service_role;
ALTER TABLE public.care_machines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_machines read approved" ON public.care_machines FOR SELECT
  USING (is_approved(auth.uid()));
CREATE POLICY "care_machines write admin/manager" ON public.care_machines FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role));
CREATE TRIGGER care_machines_updated_at BEFORE UPDATE ON public.care_machines
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();

CREATE INDEX IF NOT EXISTS care_machines_unit_idx ON public.care_machines(unit_id);
CREATE INDEX IF NOT EXISTS care_machines_product_idx ON public.care_machines(product_id);

-- Sequence tracker per unit (never reused)
CREATE TABLE IF NOT EXISTS public.care_unit_seq (
  unit_id uuid PRIMARY KEY REFERENCES public.care_units(id) ON DELETE CASCADE,
  last_seq integer NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_unit_seq TO authenticated;
GRANT ALL ON public.care_unit_seq TO service_role;
ALTER TABLE public.care_unit_seq ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_unit_seq read approved" ON public.care_unit_seq FOR SELECT
  USING (is_approved(auth.uid()));
CREATE POLICY "care_unit_seq write admin/manager" ON public.care_unit_seq FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role));

-- Auto-assign seq_number on insert (per unit, never reused)
CREATE OR REPLACE FUNCTION public.tg_care_machines_assign_seq()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_seq integer;
  max_existing integer;
BEGIN
  IF NEW.seq_number IS NOT NULL AND NEW.seq_number > 0 THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.care_unit_seq (unit_id, last_seq)
    VALUES (NEW.unit_id, 0)
    ON CONFLICT (unit_id) DO NOTHING;
  SELECT COALESCE(MAX(seq_number),0) INTO max_existing
    FROM public.care_machines WHERE unit_id = NEW.unit_id;
  UPDATE public.care_unit_seq
     SET last_seq = GREATEST(last_seq, max_existing) + 1
   WHERE unit_id = NEW.unit_id
   RETURNING last_seq INTO next_seq;
  NEW.seq_number := next_seq;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS care_machines_assign_seq ON public.care_machines;
CREATE TRIGGER care_machines_assign_seq BEFORE INSERT ON public.care_machines
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_machines_assign_seq();

-- Bump last_seq if a manually-set seq exceeds it (keeps counter monotonic)
CREATE OR REPLACE FUNCTION public.tg_care_machines_bump_seq()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.care_unit_seq (unit_id, last_seq)
    VALUES (NEW.unit_id, NEW.seq_number)
    ON CONFLICT (unit_id) DO UPDATE
      SET last_seq = GREATEST(public.care_unit_seq.last_seq, EXCLUDED.last_seq);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS care_machines_bump_seq ON public.care_machines;
CREATE TRIGGER care_machines_bump_seq AFTER INSERT ON public.care_machines
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_machines_bump_seq();

-- Seed initial units
INSERT INTO public.care_units (name, code) VALUES
  ('Rio das Pedras','RDP'),
  ('Aricanduva','ARI'),
  ('Tatuapé','TAT')
ON CONFLICT (name) DO NOTHING;
