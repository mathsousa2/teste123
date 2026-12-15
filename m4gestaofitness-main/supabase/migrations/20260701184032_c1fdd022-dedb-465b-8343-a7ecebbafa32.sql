CREATE TABLE public.maintenance_machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL,
  name text NOT NULL,
  numero text,
  tipo text,
  marca text,
  serial text,
  andar text,
  zona text,
  ordem int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'funcionando',
  observacoes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_machines_status_check CHECK (status IN ('funcionando','manutencao','fora'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_machines TO authenticated;
GRANT ALL ON public.maintenance_machines TO service_role;

ALTER TABLE public.maintenance_machines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated approved users can read machines"
  ON public.maintenance_machines FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()));

CREATE POLICY "Admins insert machines"
  ON public.maintenance_machines FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin'::public.app_role));

CREATE POLICY "Admins update machines"
  ON public.maintenance_machines FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::public.app_role));

CREATE POLICY "Admins delete machines"
  ON public.maintenance_machines FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'::public.app_role));

CREATE INDEX maintenance_machines_unit_idx ON public.maintenance_machines (unit_id);

CREATE TRIGGER maintenance_machines_updated_at
  BEFORE UPDATE ON public.maintenance_machines
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();