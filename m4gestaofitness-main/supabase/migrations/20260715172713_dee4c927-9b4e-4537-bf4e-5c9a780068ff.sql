
-- 1) Tabela de regras globais de manutenção
CREATE TABLE public.care_maintenance_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  nome text NOT NULL,
  material text NULL,
  ideal_days int NOT NULL,
  limite_days int NOT NULL,
  checklist jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.care_maintenance_rules TO authenticated;
GRANT ALL ON public.care_maintenance_rules TO service_role;

ALTER TABLE public.care_maintenance_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "care_maintenance_rules_read"
  ON public.care_maintenance_rules FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "care_maintenance_rules_write"
  ON public.care_maintenance_rules FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Seed das 4 regras iniciais
INSERT INTO public.care_maintenance_rules (key, nome, material, ideal_days, limite_days, checklist) VALUES
  ('guias',              'Lubrificar guias',    'Óleo Singer',  7,   15,  NULL),
  ('engraxamento',       'Engraxar',            'Graxa Azul',   40,  40,  NULL),
  ('esteira_preventiva', 'Preventiva',          NULL,           40,  40,
    '["Inspeção geral do equipamento","Limpeza interna","Verificação das correias","Inspeção dos roletes","Verificação dos componentes eletrônicos"]'::jsonb),
  ('esteira_profunda',   'Preventiva profunda', NULL,           180, 180,
    '["Limpeza profunda","Enceramento completo do deck (Cera de Carnaúba)"]'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 2) Novas colunas em care_products
ALTER TABLE public.care_products
  ADD COLUMN IF NOT EXISTS tem_guias         boolean NULL,
  ADD COLUMN IF NOT EXISTS tem_engraxamento  boolean NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cardio_tipo       text    NULL,
  ADD COLUMN IF NOT EXISTS estacoes          int     NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS estacoes_labels   jsonb   NULL;

ALTER TABLE public.care_products
  DROP CONSTRAINT IF EXISTS care_products_cardio_tipo_check;
ALTER TABLE public.care_products
  ADD CONSTRAINT care_products_cardio_tipo_check
  CHECK (cardio_tipo IS NULL OR cardio_tipo IN ('esteira','bike','eliptico'));

ALTER TABLE public.care_products
  DROP CONSTRAINT IF EXISTS care_products_estacoes_check;
ALTER TABLE public.care_products
  ADD CONSTRAINT care_products_estacoes_check
  CHECK (estacoes BETWEEN 1 AND 6);

-- 3) Seed dos Cross Overs existentes
UPDATE public.care_products
   SET estacoes = 2,
       estacoes_labels = '["Lado esquerdo","Lado direito"]'::jsonb
 WHERE name IN ('Cross Over (Angular)','Cross Over (Paralelo)');

UPDATE public.care_products
   SET estacoes = 3,
       estacoes_labels = '["Lado esquerdo","Lado direito","Smith"]'::jsonb
 WHERE name = 'Cross Over com Smith';
