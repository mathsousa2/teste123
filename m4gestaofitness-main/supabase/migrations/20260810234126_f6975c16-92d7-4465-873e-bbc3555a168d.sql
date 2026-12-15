CREATE POLICY "fin docs select" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'financiamentos' AND public.is_approved(auth.uid()) AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));

CREATE POLICY "fin docs insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'financiamentos' AND public.is_approved(auth.uid()) AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));

CREATE POLICY "fin docs update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'financiamentos' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]))
WITH CHECK (bucket_id = 'financiamentos' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));

CREATE POLICY "fin docs delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'financiamentos' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));