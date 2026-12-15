ALTER TABLE public.care_maintenance_events
  ADD COLUMN IF NOT EXISTS antecipada boolean NOT NULL DEFAULT false;