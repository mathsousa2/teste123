
ALTER TABLE public.care_selection_systems
  ADD COLUMN IF NOT EXISTS exclusive_brand_id uuid REFERENCES public.care_brands(id) ON DELETE SET NULL;

-- Link Lock N Load® exclusively to Nautilus (musculacao)
UPDATE public.care_selection_systems s
   SET exclusive_brand_id = b.id
  FROM public.care_brands b
 WHERE s.name = 'Lock N Load®'
   AND b.name ILIKE 'Nautilus'
   AND b.sector = 'musculacao';

-- Fix existing data: any product not-of-that-brand using an exclusive system → Pino seletor
WITH pino AS (
  SELECT id FROM public.care_selection_systems WHERE name = 'Pino seletor' LIMIT 1
)
UPDATE public.care_products p
   SET selection_system_id = (SELECT id FROM pino)
  FROM public.care_selection_systems s
 WHERE p.selection_system_id = s.id
   AND s.exclusive_brand_id IS NOT NULL
   AND (p.brand_id IS NULL OR p.brand_id <> s.exclusive_brand_id);

-- Clear any brand default that isn't allowed (brand set as default of an exclusive system belonging to another brand)
UPDATE public.care_brands b
   SET default_selection_system_id = NULL
  FROM public.care_selection_systems s
 WHERE b.default_selection_system_id = s.id
   AND s.exclusive_brand_id IS NOT NULL
   AND s.exclusive_brand_id <> b.id;

-- Validation trigger on products
CREATE OR REPLACE FUNCTION public.tg_care_products_validate_selection_system()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  excl uuid;
BEGIN
  IF NEW.selection_system_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT exclusive_brand_id INTO excl
    FROM public.care_selection_systems
   WHERE id = NEW.selection_system_id;
  IF excl IS NOT NULL AND (NEW.brand_id IS NULL OR NEW.brand_id <> excl) THEN
    RAISE EXCEPTION 'Sistema de seleção exclusivo de outra marca';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_care_products_validate_selection_system ON public.care_products;
CREATE TRIGGER trg_care_products_validate_selection_system
BEFORE INSERT OR UPDATE ON public.care_products
FOR EACH ROW EXECUTE FUNCTION public.tg_care_products_validate_selection_system();

-- Validation trigger on brand default selection system
CREATE OR REPLACE FUNCTION public.tg_care_brands_validate_default_selection()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  excl uuid;
BEGIN
  IF NEW.default_selection_system_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT exclusive_brand_id INTO excl
    FROM public.care_selection_systems
   WHERE id = NEW.default_selection_system_id;
  IF excl IS NOT NULL AND excl <> NEW.id THEN
    RAISE EXCEPTION 'Sistema de seleção exclusivo de outra marca';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_care_brands_validate_default_selection ON public.care_brands;
CREATE TRIGGER trg_care_brands_validate_default_selection
BEFORE INSERT OR UPDATE ON public.care_brands
FOR EACH ROW EXECUTE FUNCTION public.tg_care_brands_validate_default_selection();
