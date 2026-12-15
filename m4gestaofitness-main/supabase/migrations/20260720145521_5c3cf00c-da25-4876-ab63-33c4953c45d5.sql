
-- A) phone_verified_at + trigger to reset on phone change
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

CREATE OR REPLACE FUNCTION public.tg_profiles_reset_phone_verified()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    NEW.phone_verified_at := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_profiles_reset_phone_verified ON public.profiles;
CREATE TRIGGER trg_profiles_reset_phone_verified
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.tg_profiles_reset_phone_verified();

-- store phone on access requests so gestor sees it na fila (opcional)
ALTER TABLE public.care_access_requests ADD COLUMN IF NOT EXISTS phone text;
