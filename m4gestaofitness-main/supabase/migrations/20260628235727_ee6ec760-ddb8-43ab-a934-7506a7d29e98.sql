
-- 1) Drop legacy permissive policies
DROP POLICY IF EXISTS "Signed-in users read extras" ON public.extras;
DROP POLICY IF EXISTS "Signed-in users read lease_adjustments" ON public.lease_adjustments;
DROP POLICY IF EXISTS "Signed-in users read entries" ON public.monthly_entries;
DROP POLICY IF EXISTS "Signed-in users can read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Signed-in users read units" ON public.units;
DROP POLICY IF EXISTS "Managers and admins write extras" ON public.extras;
DROP POLICY IF EXISTS "Managers and admins write lease_adjustments" ON public.lease_adjustments;
DROP POLICY IF EXISTS "Managers and admins write entries" ON public.monthly_entries;
DROP POLICY IF EXISTS "Admins manage units" ON public.units;
-- Redundant duplicate (profile_self_update covers it)
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
-- Redundant duplicate admin-only selects (profile_self_read / approved_read already cover admins)
DROP POLICY IF EXISTS "Admins can select all profiles" ON public.profiles;

-- 2) Lock down SECURITY DEFINER function execution
-- Revoke from anon and PUBLIC on all definer functions
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_approved(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_access_unit(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.user_can_see_all_units(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.approve_user(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.deny_user(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.change_user_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_user_units(uuid, text[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.wipe_finance_data() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.complete_my_onboarding(text, text) FROM PUBLIC, anon;

-- Trigger-only functions: revoke from everyone (triggers run as owner regardless)
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_extras_updated_at() FROM PUBLIC, anon, authenticated;
