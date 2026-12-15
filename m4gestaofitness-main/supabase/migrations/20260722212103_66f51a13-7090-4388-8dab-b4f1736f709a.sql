
CREATE OR REPLACE FUNCTION public.care_email_has_account(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users WHERE lower(email) = lower(_email)
  );
$$;

REVOKE ALL ON FUNCTION public.care_email_has_account(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.care_email_has_account(text) FROM anon;
REVOKE ALL ON FUNCTION public.care_email_has_account(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.care_email_has_account(text) TO service_role;
