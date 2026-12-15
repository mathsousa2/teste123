CREATE TABLE IF NOT EXISTS public.app_flags (
  chave text PRIMARY KEY,
  ligado boolean NOT NULL DEFAULT true,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.app_flags TO authenticated;
GRANT INSERT, UPDATE ON public.app_flags TO authenticated;
GRANT ALL ON public.app_flags TO service_role;

ALTER TABLE public.app_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "app_flags leitura autenticada" ON public.app_flags
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "app_flags escrita admin" ON public.app_flags
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "app_flags update admin" ON public.app_flags
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.app_flags (chave, ligado) VALUES ('orion_ativo', true)
  ON CONFLICT (chave) DO NOTHING;

ALTER TABLE public.finance_ia_perguntas
  ADD COLUMN IF NOT EXISTS tokens_entrada int,
  ADD COLUMN IF NOT EXISTS tokens_cache int,
  ADD COLUMN IF NOT EXISTS tokens_saida int,
  ADD COLUMN IF NOT EXISTS modelo_roteador text,
  ADD COLUMN IF NOT EXISTS modelo_escritor text;