
GRANT EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[]) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[], numeric[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[], numeric[]) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.set_user_units(uuid, text[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_user_units(uuid, text[]) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.set_user_units(uuid, text[], numeric[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_user_units(uuid, text[], numeric[]) FROM anon, public;
