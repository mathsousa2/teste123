
CREATE TYPE public.care_access_request_status AS ENUM ('pending','handled','dismissed');

CREATE TABLE public.care_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  unit_id uuid NOT NULL REFERENCES public.care_units(id) ON DELETE CASCADE,
  machine_code text,
  status public.care_access_request_status NOT NULL DEFAULT 'pending',
  handled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  handled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate open requests for same email+unit
CREATE UNIQUE INDEX care_access_requests_open_unique
  ON public.care_access_requests (lower(email), unit_id)
  WHERE status = 'pending';

CREATE INDEX care_access_requests_unit_status_idx
  ON public.care_access_requests (unit_id, status, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.care_access_requests TO authenticated;
GRANT INSERT ON public.care_access_requests TO anon;
GRANT ALL ON public.care_access_requests TO service_role;

ALTER TABLE public.care_access_requests ENABLE ROW LEVEL SECURITY;

-- Anyone can create a request (name/email length-bounded)
CREATE POLICY "Anyone can create access request"
  ON public.care_access_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(btrim(name)) BETWEEN 1 AND 120
    AND length(btrim(email)) BETWEEN 5 AND 255
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND (machine_code IS NULL OR length(machine_code) <= 60)
    AND status = 'pending'
  );

-- Admin/GG see all; managers/leaders see their units
CREATE POLICY "Care managers can view requests"
  ON public.care_access_requests
  FOR SELECT
  TO authenticated
  USING (
    public.care_is_admin_or_gg(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.care_user_roles
      WHERE user_id = auth.uid()
        AND unit_id = care_access_requests.unit_id
        AND role IN ('gerente_unidade','lider')
    )
  );

CREATE POLICY "Care managers can update requests"
  ON public.care_access_requests
  FOR UPDATE
  TO authenticated
  USING (
    public.care_is_admin_or_gg(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.care_user_roles
      WHERE user_id = auth.uid()
        AND unit_id = care_access_requests.unit_id
        AND role IN ('gerente_unidade','lider')
    )
  );

CREATE TRIGGER tg_care_access_requests_updated_at
  BEFORE UPDATE ON public.care_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();
