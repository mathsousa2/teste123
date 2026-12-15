CREATE TABLE public.proj_projetos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.proj_projetos TO authenticated;
GRANT ALL ON public.proj_projetos TO service_role;

ALTER TABLE public.proj_projetos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "proj_projetos_select_own" ON public.proj_projetos FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "proj_projetos_insert_own" ON public.proj_projetos FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "proj_projetos_update_own" ON public.proj_projetos FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "proj_projetos_delete_own" ON public.proj_projetos FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.proj_equipamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL,
  marca text NOT NULL,
  linha text,
  codigo text,
  setor text NOT NULL,
  comprimento_cm numeric NOT NULL,
  largura_cm numeric NOT NULL,
  grupos text[] NOT NULL DEFAULT '{}'::text[],
  care_product_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.proj_equipamentos TO authenticated;
GRANT ALL ON public.proj_equipamentos TO service_role;

ALTER TABLE public.proj_equipamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "proj_equipamentos_select_own" ON public.proj_equipamentos FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "proj_equipamentos_insert_own" ON public.proj_equipamentos FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "proj_equipamentos_update_own" ON public.proj_equipamentos FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "proj_equipamentos_delete_own" ON public.proj_equipamentos FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.proj_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

CREATE TRIGGER proj_projetos_set_updated_at
BEFORE UPDATE ON public.proj_projetos
FOR EACH ROW EXECUTE FUNCTION public.proj_set_updated_at();