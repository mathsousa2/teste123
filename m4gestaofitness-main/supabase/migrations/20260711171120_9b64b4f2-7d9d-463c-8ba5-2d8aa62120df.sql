
ALTER TABLE public.care_machines
  ADD COLUMN IF NOT EXISTS map_x numeric NULL,
  ADD COLUMN IF NOT EXISTS map_y numeric NULL,
  ADD COLUMN IF NOT EXISTS map_floor text NULL;
