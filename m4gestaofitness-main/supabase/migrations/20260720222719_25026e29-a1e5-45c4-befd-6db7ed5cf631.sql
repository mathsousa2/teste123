
CREATE TABLE public.care_tecnico_agenda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.care_units(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  periodo text NOT NULL CHECK (periodo IN ('manha','tarde')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, weekday, periodo)
);

CREATE INDEX care_tecnico_agenda_unit_idx ON public.care_tecnico_agenda (unit_id);
CREATE INDEX care_tecnico_agenda_user_idx ON public.care_tecnico_agenda (user_id);

GRANT SELECT ON public.care_tecnico_agenda TO authenticated;
GRANT ALL ON public.care_tecnico_agenda TO service_role;

ALTER TABLE public.care_tecnico_agenda ENABLE ROW LEVEL SECURITY;

-- Leitura: qualquer usuário com papel no Care, ou admin do app.
CREATE POLICY "care_tecnico_agenda_read"
  ON public.care_tecnico_agenda
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.care_user_roles cur WHERE cur.user_id = auth.uid())
  );

-- Sem políticas de INSERT/UPDATE/DELETE — escrita somente via service_role (server functions).

CREATE TRIGGER care_tecnico_agenda_updated_at
  BEFORE UPDATE ON public.care_tecnico_agenda
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();
