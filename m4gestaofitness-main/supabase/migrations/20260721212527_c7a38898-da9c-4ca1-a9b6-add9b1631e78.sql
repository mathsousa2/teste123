CREATE TABLE public.care_wa_debug (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  context text,
  phone text,
  http_status int,
  ok boolean,
  response jsonb
);
GRANT ALL ON public.care_wa_debug TO service_role;
ALTER TABLE public.care_wa_debug ENABLE ROW LEVEL SECURITY;
CREATE INDEX care_wa_debug_created_at_idx ON public.care_wa_debug (created_at DESC);