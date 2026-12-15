
CREATE TABLE public.resultado_congelado (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  ano integer NOT NULL,
  mes integer NOT NULL CHECK (mes >= 0 AND mes <= 11),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  observacao text,
  ativo boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX resultado_congelado_uq
  ON public.resultado_congelado (unit_id, ano, mes, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.resultado_congelado TO authenticated;
GRANT ALL ON public.resultado_congelado TO service_role;

ALTER TABLE public.resultado_congelado ENABLE ROW LEVEL SECURITY;

CREATE POLICY "resultado_congelado_select_authenticated"
  ON public.resultado_congelado FOR SELECT TO authenticated USING (true);

CREATE POLICY "resultado_congelado_insert_admin"
  ON public.resultado_congelado FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "resultado_congelado_update_admin"
  ON public.resultado_congelado FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "resultado_congelado_delete_admin"
  ON public.resultado_congelado FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER tg_resultado_congelado_updated_at
  BEFORE UPDATE ON public.resultado_congelado
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();
