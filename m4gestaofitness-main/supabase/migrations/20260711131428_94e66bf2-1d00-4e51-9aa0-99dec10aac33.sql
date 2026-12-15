
CREATE TABLE public.care_selection_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  parts_notes text,
  preventive_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_selection_systems TO authenticated;
GRANT ALL ON public.care_selection_systems TO service_role;
ALTER TABLE public.care_selection_systems ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_selection_systems read approved" ON public.care_selection_systems
  FOR SELECT TO authenticated USING (is_approved(auth.uid()));
CREATE POLICY "care_selection_systems write admin/manager" ON public.care_selection_systems
  TO authenticated USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role));
CREATE TRIGGER trg_care_selection_systems_updated_at BEFORE UPDATE ON public.care_selection_systems
  FOR EACH ROW EXECUTE FUNCTION tg_care_updated_at();

CREATE TABLE public.care_load_maintenance (
  load_type care_load_type PRIMARY KEY,
  parts_notes text,
  preventive_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_load_maintenance TO authenticated;
GRANT ALL ON public.care_load_maintenance TO service_role;
ALTER TABLE public.care_load_maintenance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_load_maintenance read approved" ON public.care_load_maintenance
  FOR SELECT TO authenticated USING (is_approved(auth.uid()));
CREATE POLICY "care_load_maintenance write admin/manager" ON public.care_load_maintenance
  TO authenticated USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role));

ALTER TABLE public.care_products
  ADD COLUMN selection_system_id uuid REFERENCES public.care_selection_systems(id) ON DELETE SET NULL,
  ADD COLUMN is_conjugated boolean NOT NULL DEFAULT false;

ALTER TABLE public.care_brands
  ADD COLUMN default_selection_system_id uuid REFERENCES public.care_selection_systems(id) ON DELETE SET NULL;

INSERT INTO public.care_selection_systems (name, parts_notes, preventive_notes) VALUES
  ('Pino seletor', 'pino seletor, furos da coluna de peso, cabos e roldanas', 'verificar desgaste do pino e folga nos furos; lubrificar hastes-guia'),
  ('Lock N Load®', 'botões seletores, molas internas, cabos e roldanas', 'testar o travamento de cada botão; reposição é peça própria Nautilus (prever prazo/estoque)');

INSERT INTO public.care_load_maintenance (load_type, parts_notes, preventive_notes) VALUES
  ('anilheiro', 'rolamentos, buchas e pegadores de anilha', 'engraxar rolamentos e verificar folgas'),
  ('bateria', NULL, NULL);

UPDATE public.care_brands
  SET default_selection_system_id = (SELECT id FROM public.care_selection_systems WHERE name='Lock N Load®')
  WHERE lower(name) = 'nautilus';

UPDATE public.care_products
  SET selection_system_id = (SELECT id FROM public.care_selection_systems WHERE name='Lock N Load®')
  WHERE load_type = 'bateria'
    AND brand_id IN (SELECT id FROM public.care_brands WHERE lower(name) = 'nautilus');

UPDATE public.care_products
  SET selection_system_id = (SELECT id FROM public.care_selection_systems WHERE name='Pino seletor')
  WHERE load_type = 'bateria' AND selection_system_id IS NULL;

UPDATE public.care_products
  SET is_conjugated = true,
      name = btrim(regexp_replace(name, '\s*\(Conjugado\)\s*', ' ', 'gi'))
  WHERE name ILIKE '%(Conjugado)%';
