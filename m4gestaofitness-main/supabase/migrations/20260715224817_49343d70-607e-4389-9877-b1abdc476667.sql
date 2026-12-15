ALTER TABLE public.care_maintenance_events
  ADD COLUMN IF NOT EXISTS completion_method text NOT NULL DEFAULT 'qr';

-- Backfill: registros existentes com verified_by_qr=true → 'qr'; caso contrário 'manual'.
-- (rodada uma vez após o DEFAULT já ter cuidado das linhas novas)
UPDATE public.care_maintenance_events
   SET completion_method = CASE WHEN verified_by_qr = true THEN 'qr' ELSE 'manual' END
 WHERE completion_method = 'qr' AND verified_by_qr = false;

ALTER TABLE public.care_maintenance_events
  DROP CONSTRAINT IF EXISTS care_maintenance_events_completion_method_check;
ALTER TABLE public.care_maintenance_events
  ADD CONSTRAINT care_maintenance_events_completion_method_check
  CHECK (completion_method IN ('qr','qr_damaged','manual'));