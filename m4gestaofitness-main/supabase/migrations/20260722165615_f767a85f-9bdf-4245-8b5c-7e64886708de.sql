
CREATE TABLE IF NOT EXISTS public.care_tecnico_agenda_dia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  data date NOT NULL,
  periodo text NOT NULL CHECK (periodo IN ('livre','dia','madrugada','manha','tarde','noite','horario')),
  hora_inicio time NULL,
  hora_fim time NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT care_tecnico_agenda_dia_unique_user_data UNIQUE (user_id, data),
  CONSTRAINT care_tecnico_agenda_dia_horario_chk CHECK (
    (periodo = 'horario' AND hora_inicio IS NOT NULL AND hora_fim IS NOT NULL)
    OR (periodo <> 'horario' AND hora_inicio IS NULL AND hora_fim IS NULL)
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_tecnico_agenda_dia TO authenticated;
GRANT ALL ON public.care_tecnico_agenda_dia TO service_role;

CREATE INDEX IF NOT EXISTS care_tecnico_agenda_dia_unit_data_idx ON public.care_tecnico_agenda_dia (unit_id, data);
CREATE INDEX IF NOT EXISTS care_tecnico_agenda_dia_user_data_idx ON public.care_tecnico_agenda_dia (user_id, data);

ALTER TABLE public.care_tecnico_agenda_dia ENABLE ROW LEVEL SECURITY;

CREATE POLICY care_tecnico_agenda_dia_select ON public.care_tecnico_agenda_dia
  FOR SELECT TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id) OR user_id = auth.uid());

CREATE POLICY care_tecnico_agenda_dia_insert ON public.care_tecnico_agenda_dia
  FOR INSERT TO authenticated
  WITH CHECK (public.care_can_manage_unit(auth.uid(), unit_id));

CREATE POLICY care_tecnico_agenda_dia_update ON public.care_tecnico_agenda_dia
  FOR UPDATE TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id))
  WITH CHECK (public.care_can_manage_unit(auth.uid(), unit_id));

CREATE POLICY care_tecnico_agenda_dia_delete ON public.care_tecnico_agenda_dia
  FOR DELETE TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id));

CREATE TRIGGER care_tecnico_agenda_dia_updated_at
  BEFORE UPDATE ON public.care_tecnico_agenda_dia
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();
