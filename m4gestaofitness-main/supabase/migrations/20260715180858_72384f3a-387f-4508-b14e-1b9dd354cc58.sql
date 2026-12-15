
CREATE TABLE public.care_maintenance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id uuid NOT NULL REFERENCES public.care_machines(id) ON DELETE CASCADE,
  rule_key text NOT NULL,
  station_label text,
  done_at timestamptz NOT NULL DEFAULT now(),
  done_by uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX care_maintenance_events_lookup_idx
  ON public.care_maintenance_events (machine_id, rule_key, done_at DESC);

GRANT SELECT, INSERT ON public.care_maintenance_events TO authenticated;
GRANT ALL ON public.care_maintenance_events TO service_role;

ALTER TABLE public.care_maintenance_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "care_maintenance_events_read"
  ON public.care_maintenance_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.care_machines m
      WHERE m.id = machine_id
        AND public.care_can_access_unit(auth.uid(), m.unit_id)
    )
  );

CREATE POLICY "care_maintenance_events_insert"
  ON public.care_maintenance_events FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.care_machines m
      WHERE m.id = machine_id
        AND public.care_can_access_unit(auth.uid(), m.unit_id)
    )
  );
