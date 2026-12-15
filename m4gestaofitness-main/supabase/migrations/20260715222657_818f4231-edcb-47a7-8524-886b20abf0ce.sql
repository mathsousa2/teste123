ALTER TABLE public.care_maintenance_events
  ADD COLUMN IF NOT EXISTS verified_by_qr boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS photo_url text;