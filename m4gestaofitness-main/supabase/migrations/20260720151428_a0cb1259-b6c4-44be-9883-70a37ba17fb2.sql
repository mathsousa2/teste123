CREATE TABLE IF NOT EXISTS public.care_phone_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  phone text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS care_phone_verifications_user_idx ON public.care_phone_verifications(user_id);
CREATE INDEX IF NOT EXISTS care_phone_verifications_created_idx ON public.care_phone_verifications(created_at);

GRANT ALL ON public.care_phone_verifications TO service_role;

ALTER TABLE public.care_phone_verifications ENABLE ROW LEVEL SECURITY;
-- No client policies: only service_role (server) can read/write.
