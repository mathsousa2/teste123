
-- 1) wipe test data
DELETE FROM public.care_products;

-- 2) drop old muscle_group column + enum
ALTER TABLE public.care_products DROP COLUMN IF EXISTS muscle_group;
DROP TYPE IF EXISTS public.care_muscle_group;

-- 3) editable muscle groups
CREATE TABLE IF NOT EXISTS public.care_muscle_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_muscle_groups TO authenticated;
GRANT ALL ON public.care_muscle_groups TO service_role;
ALTER TABLE public.care_muscle_groups ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='care_muscle_groups' AND policyname='care_mg read approved') THEN
    CREATE POLICY "care_mg read approved" ON public.care_muscle_groups FOR SELECT TO authenticated USING (public.is_approved(auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='care_muscle_groups' AND policyname='care_mg write admin/manager') THEN
    CREATE POLICY "care_mg write admin/manager" ON public.care_muscle_groups FOR ALL TO authenticated
      USING (public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'manager'::public.app_role))
      WITH CHECK (public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'manager'::public.app_role));
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_care_mg_updated_at ON public.care_muscle_groups;
CREATE TRIGGER trg_care_mg_updated_at BEFORE UPDATE ON public.care_muscle_groups
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();

-- seed
INSERT INTO public.care_muscle_groups (name) VALUES
  ('Pernas'),('Ombros'),('Costas'),('Bíceps'),('Tríceps'),
  ('Peito'),('Lombar'),('Abdômen'),('Panturrilha'),('Antebraço'),('Multi')
ON CONFLICT (name) DO NOTHING;

-- 4) junction table
CREATE TABLE IF NOT EXISTS public.care_product_muscle_groups (
  product_id uuid NOT NULL REFERENCES public.care_products(id) ON DELETE CASCADE,
  muscle_group_id uuid NOT NULL REFERENCES public.care_muscle_groups(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, muscle_group_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_product_muscle_groups TO authenticated;
GRANT ALL ON public.care_product_muscle_groups TO service_role;
ALTER TABLE public.care_product_muscle_groups ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='care_product_muscle_groups' AND policyname='care_pmg read approved') THEN
    CREATE POLICY "care_pmg read approved" ON public.care_product_muscle_groups FOR SELECT TO authenticated USING (public.is_approved(auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='care_product_muscle_groups' AND policyname='care_pmg write admin/manager') THEN
    CREATE POLICY "care_pmg write admin/manager" ON public.care_product_muscle_groups FOR ALL TO authenticated
      USING (public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'manager'::public.app_role))
      WITH CHECK (public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'manager'::public.app_role));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_care_pmg_mg ON public.care_product_muscle_groups(muscle_group_id);

-- 5) brands normalization
UPDATE public.care_brands SET name='Hammer Strength'
  WHERE sector='musculacao' AND name='Hammer'
  AND NOT EXISTS (SELECT 1 FROM public.care_brands WHERE sector='musculacao' AND name='Hammer Strength');

INSERT INTO public.care_brands (name, sector) VALUES
  ('Hammer Strength','musculacao'),
  ('Life Fitness','musculacao'),
  ('Total Health','musculacao'),
  ('Movement','cardio'),
  ('Total Health','cardio')
ON CONFLICT (sector, name) DO NOTHING;
