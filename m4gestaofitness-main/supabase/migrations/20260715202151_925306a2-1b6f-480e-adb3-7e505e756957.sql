ALTER TABLE public.care_maintenance_events
  ADD COLUMN IF NOT EXISTS client_event_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS care_maintenance_events_client_event_id_key
  ON public.care_maintenance_events (client_event_id)
  WHERE client_event_id IS NOT NULL;