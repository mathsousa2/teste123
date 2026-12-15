ALTER TABLE public.care_occurrences ADD COLUMN IF NOT EXISTS client_report_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS care_occurrences_client_report_id_uniq
  ON public.care_occurrences (client_report_id)
  WHERE client_report_id IS NOT NULL;