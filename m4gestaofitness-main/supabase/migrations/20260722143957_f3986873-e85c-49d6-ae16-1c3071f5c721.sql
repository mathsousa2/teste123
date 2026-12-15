CREATE OR REPLACE FUNCTION public.care_is_gestao(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_uid, 'admin'::public.app_role)
      OR EXISTS (
        SELECT 1 FROM public.care_user_roles
        WHERE user_id = _uid
          AND role::text IN ('gerente_geral','gerente_unidade','lider')
      );
$$;
REVOKE EXECUTE ON FUNCTION public.care_is_gestao(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_is_gestao(uuid) TO authenticated;

DROP POLICY IF EXISTS "care-photos authenticated update" ON storage.objects;
CREATE POLICY "care-photos update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'care-photos' AND (name NOT LIKE 'products/%' OR public.care_is_gestao(auth.uid())))
  WITH CHECK (bucket_id = 'care-photos' AND (name NOT LIKE 'products/%' OR public.care_is_gestao(auth.uid())));

DROP POLICY IF EXISTS "care-photos authenticated delete" ON storage.objects;
CREATE POLICY "care-photos delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'care-photos' AND (name NOT LIKE 'products/%' OR public.care_is_gestao(auth.uid())));