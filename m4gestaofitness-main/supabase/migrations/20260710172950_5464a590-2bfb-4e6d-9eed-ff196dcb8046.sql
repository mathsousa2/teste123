ALTER TABLE public.care_products ADD COLUMN IF NOT EXISTS manufacturer_code text;

DO $$ BEGIN
  CREATE POLICY "care-photos read public" ON storage.objects
    FOR SELECT USING (bucket_id = 'care-photos');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "care-photos authenticated insert" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'care-photos');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "care-photos authenticated update" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'care-photos') WITH CHECK (bucket_id = 'care-photos');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "care-photos authenticated delete" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'care-photos');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;