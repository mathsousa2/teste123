
GRANT SELECT ON public.care_units TO anon;

CREATE POLICY "Anyone can list units (public)"
  ON public.care_units
  FOR SELECT
  TO anon
  USING (true);
