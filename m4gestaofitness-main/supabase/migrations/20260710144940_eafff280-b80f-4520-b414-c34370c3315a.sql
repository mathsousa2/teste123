
-- Enums
DO $$ BEGIN
  CREATE TYPE public.care_sector AS ENUM ('cardio','musculacao','peso_livre');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.care_muscle_group AS ENUM ('peito','costas','pernas','ombros','biceps','triceps','abdomen','gluteos');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.care_load_type AS ENUM ('bateria','anilheiro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.care_voltage AS ENUM ('110','220');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Brands
CREATE TABLE IF NOT EXISTS public.care_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sector public.care_sector NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sector, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_brands TO authenticated;
GRANT ALL ON public.care_brands TO service_role;
ALTER TABLE public.care_brands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_brands read approved" ON public.care_brands FOR SELECT TO authenticated USING (public.is_approved(auth.uid()));
CREATE POLICY "care_brands write admin/manager" ON public.care_brands FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

-- Models
CREATE TABLE IF NOT EXISTS public.care_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES public.care_brands(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brand_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_models TO authenticated;
GRANT ALL ON public.care_models TO service_role;
ALTER TABLE public.care_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_models read approved" ON public.care_models FOR SELECT TO authenticated USING (public.is_approved(auth.uid()));
CREATE POLICY "care_models write admin/manager" ON public.care_models FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

-- Products (catálogo global)
CREATE TABLE IF NOT EXISTS public.care_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sector public.care_sector NOT NULL,
  brand_id uuid REFERENCES public.care_brands(id) ON DELETE SET NULL,
  model_id uuid REFERENCES public.care_models(id) ON DELETE SET NULL,
  photo_url text,
  -- cardio
  electric boolean,
  voltage public.care_voltage,
  -- musculacao
  load_type public.care_load_type,
  muscle_group public.care_muscle_group,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_products TO authenticated;
GRANT ALL ON public.care_products TO service_role;
ALTER TABLE public.care_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_products read approved" ON public.care_products FOR SELECT TO authenticated USING (public.is_approved(auth.uid()));
CREATE POLICY "care_products write admin/manager" ON public.care_products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

-- updated_at trigger (reuse tg_extras_updated_at pattern)
CREATE OR REPLACE FUNCTION public.tg_care_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_care_brands_updated_at ON public.care_brands;
CREATE TRIGGER trg_care_brands_updated_at BEFORE UPDATE ON public.care_brands FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();
DROP TRIGGER IF EXISTS trg_care_models_updated_at ON public.care_models;
CREATE TRIGGER trg_care_models_updated_at BEFORE UPDATE ON public.care_models FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();
DROP TRIGGER IF EXISTS trg_care_products_updated_at ON public.care_products;
CREATE TRIGGER trg_care_products_updated_at BEFORE UPDATE ON public.care_products FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();

-- Seed idempotente
WITH seed_brands(name, sector) AS (
  VALUES
    ('Life Fitness','musculacao'::public.care_sector),
    ('Hammer Strength','musculacao'),
    ('Total Health','musculacao'),
    ('Nautilus','musculacao'),
    ('Movement','cardio'),
    ('Total Health','cardio')
)
INSERT INTO public.care_brands (name, sector)
SELECT name, sector FROM seed_brands
ON CONFLICT (sector, name) DO NOTHING;

WITH seed_models(brand_name, sector, model_name) AS (
  VALUES
    ('Life Fitness','musculacao'::public.care_sector,'Axiom'),
    ('Life Fitness','musculacao','Insignia'),
    ('Life Fitness','musculacao','Optima'),
    ('Hammer Strength','musculacao','Select'),
    ('Hammer Strength','musculacao','MTS'),
    ('Hammer Strength','musculacao','Plate Loaded'),
    ('Total Health','musculacao','RRF'),
    ('Total Health','musculacao','RRX Premium'),
    ('Total Health','musculacao','Total Strength'),
    ('Nautilus','musculacao','Inspiration'),
    ('Nautilus','musculacao','Impact'),
    ('Nautilus','musculacao','Instinct'),
    ('Nautilus','musculacao','Leverage')
)
INSERT INTO public.care_models (brand_id, name)
SELECT b.id, s.model_name
FROM seed_models s
JOIN public.care_brands b ON b.name = s.brand_name AND b.sector = s.sector
ON CONFLICT (brand_id, name) DO NOTHING;
