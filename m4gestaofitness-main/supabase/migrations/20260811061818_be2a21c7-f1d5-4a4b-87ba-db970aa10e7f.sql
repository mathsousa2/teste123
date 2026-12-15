CREATE TABLE public.finance_ia_sinonimos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  termo text NOT NULL,
  alvo_id text NOT NULL,
  criado_por uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX finance_ia_sinonimos_termo_key ON public.finance_ia_sinonimos (lower(termo));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_ia_sinonimos TO authenticated;
GRANT ALL ON public.finance_ia_sinonimos TO service_role;

ALTER TABLE public.finance_ia_sinonimos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sinonimos_select_aprovados" ON public.finance_ia_sinonimos
  FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()));

CREATE POLICY "sinonimos_admin_write" ON public.finance_ia_sinonimos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.finance_ia_perguntas
  ADD COLUMN cache_key text,
  ADD COLUMN resposta jsonb,
  ADD COLUMN dados_versao text,
  ADD COLUMN alvo_falho text,
  ADD COLUMN invariante text;

CREATE INDEX finance_ia_perguntas_cache_idx ON public.finance_ia_perguntas (cache_key, created_at DESC);