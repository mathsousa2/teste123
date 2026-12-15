
ALTER TABLE public.care_products
  ADD COLUMN IF NOT EXISTS length_cm numeric NULL,
  ADD COLUMN IF NOT EXISTS width_cm numeric NULL;

ALTER TABLE public.care_machines
  ADD COLUMN IF NOT EXISTS map_rotation numeric NOT NULL DEFAULT 0;
