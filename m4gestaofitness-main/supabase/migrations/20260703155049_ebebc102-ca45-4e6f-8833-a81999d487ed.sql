DROP POLICY IF EXISTS profile_self_update ON public.profiles;

CREATE POLICY profile_self_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND email          IS NOT DISTINCT FROM (SELECT p.email          FROM public.profiles p WHERE p.id = auth.uid())
    AND status         IS NOT DISTINCT FROM (SELECT p.status         FROM public.profiles p WHERE p.id = auth.uid())
    AND requested_role IS NOT DISTINCT FROM (SELECT p.requested_role FROM public.profiles p WHERE p.id = auth.uid())
    AND approved_at    IS NOT DISTINCT FROM (SELECT p.approved_at    FROM public.profiles p WHERE p.id = auth.uid())
    AND approved_by    IS NOT DISTINCT FROM (SELECT p.approved_by    FROM public.profiles p WHERE p.id = auth.uid())
    AND denial_reason  IS NOT DISTINCT FROM (SELECT p.denial_reason  FROM public.profiles p WHERE p.id = auth.uid())
    AND onboarded      IS NOT DISTINCT FROM (SELECT p.onboarded      FROM public.profiles p WHERE p.id = auth.uid())
    AND onboarded_at   IS NOT DISTINCT FROM (SELECT p.onboarded_at   FROM public.profiles p WHERE p.id = auth.uid())
  );