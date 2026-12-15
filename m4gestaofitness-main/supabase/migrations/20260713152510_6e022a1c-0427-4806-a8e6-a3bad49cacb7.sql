
-- Care identity: roles, unit binding, invites
CREATE TYPE public.care_role AS ENUM ('gerente_geral','gerente_unidade','lider','tecnico','professor');

-- User <-> Care roles (with optional unit binding)
CREATE TABLE public.care_user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.care_role NOT NULL,
  unit_id uuid REFERENCES public.care_units(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT care_user_roles_unit_ck CHECK (
    (role = 'gerente_geral' AND unit_id IS NULL)
    OR (role <> 'gerente_geral' AND unit_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX care_user_roles_uniq ON public.care_user_roles (user_id, role, COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX care_user_roles_user_idx ON public.care_user_roles (user_id);
CREATE INDEX care_user_roles_unit_idx ON public.care_user_roles (unit_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_user_roles TO authenticated;
GRANT ALL ON public.care_user_roles TO service_role;
ALTER TABLE public.care_user_roles ENABLE ROW LEVEL SECURITY;

-- Invites
CREATE TABLE public.care_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name text,
  role public.care_role NOT NULL,
  unit_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  requires_authorization boolean NOT NULL DEFAULT false,
  authorized_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  authorized_at timestamptz,
  status text NOT NULL DEFAULT 'pending_auth', -- pending_auth | sent | accepted | canceled | denied
  denial_reason text,
  accepted_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX care_invites_email_idx ON public.care_invites (lower(email));
CREATE INDEX care_invites_status_idx ON public.care_invites (status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_invites TO authenticated;
GRANT ALL ON public.care_invites TO service_role;
ALTER TABLE public.care_invites ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER care_invites_updated_at BEFORE UPDATE ON public.care_invites
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_updated_at();

-- ==================== helper functions ====================

CREATE OR REPLACE FUNCTION public.care_has_role(_uid uuid, _role public.care_role, _unit_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.care_user_roles
     WHERE user_id = _uid AND role = _role
       AND (_unit_id IS NULL OR unit_id = _unit_id OR unit_id IS NULL)
  )
$$;

CREATE OR REPLACE FUNCTION public.care_is_admin_or_gg(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_uid, 'admin'::public.app_role)
      OR EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id = _uid AND role = 'gerente_geral')
$$;

CREATE OR REPLACE FUNCTION public.care_can_access_unit(_uid uuid, _unit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.care_is_admin_or_gg(_uid)
      OR EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id = _uid AND unit_id = _unit_id)
$$;

CREATE OR REPLACE FUNCTION public.care_can_manage_unit(_uid uuid, _unit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.care_is_admin_or_gg(_uid)
      OR EXISTS(
        SELECT 1 FROM public.care_user_roles
         WHERE user_id = _uid AND unit_id = _unit_id
           AND role IN ('gerente_unidade','lider')
      )
$$;

CREATE OR REPLACE FUNCTION public.care_can_edit_catalog(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_uid, 'admin'::public.app_role)
$$;

CREATE OR REPLACE FUNCTION public.care_can_see_catalog(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.care_is_admin_or_gg(_uid)
$$;

-- Highest ranked care role (or admin) for a user, used for hierarchy checks
CREATE OR REPLACE FUNCTION public.care_role_rank(_role text)
RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _role
    WHEN 'admin' THEN 100
    WHEN 'gerente_geral' THEN 80
    WHEN 'gerente_unidade' THEN 60
    WHEN 'lider' THEN 40
    WHEN 'tecnico' THEN 20
    WHEN 'professor' THEN 20
    ELSE 0 END
$$;

CREATE OR REPLACE FUNCTION public.care_can_create_role(_creator uuid, _target public.care_role, _unit_ids uuid[])
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  is_admin boolean;
  is_gg boolean;
  u uuid;
BEGIN
  is_admin := public.has_role(_creator, 'admin'::public.app_role);
  IF is_admin THEN RETURN true; END IF;

  is_gg := EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id = _creator AND role='gerente_geral');
  IF is_gg THEN
    RETURN _target IN ('gerente_unidade','lider','tecnico','professor');
  END IF;

  -- gerente_unidade: pode criar lider/tecnico/professor nas suas unidades
  IF _target IN ('lider','tecnico','professor') THEN
    IF _unit_ids IS NULL OR array_length(_unit_ids,1) IS NULL THEN RETURN false; END IF;
    -- Se é gerente_unidade em TODAS as unidades solicitadas
    IF EXISTS(SELECT 1 FROM care_user_roles WHERE user_id=_creator AND role='gerente_unidade')
       AND NOT EXISTS(
         SELECT u FROM unnest(_unit_ids) AS u
         WHERE NOT EXISTS(
           SELECT 1 FROM care_user_roles
            WHERE user_id=_creator AND role='gerente_unidade' AND unit_id = u
         )
       )
    THEN RETURN true; END IF;

    -- lider: só tecnico/professor
    IF _target IN ('tecnico','professor')
       AND EXISTS(SELECT 1 FROM care_user_roles WHERE user_id=_creator AND role='lider')
       AND NOT EXISTS(
         SELECT u FROM unnest(_unit_ids) AS u
         WHERE NOT EXISTS(
           SELECT 1 FROM care_user_roles
            WHERE user_id=_creator AND role='lider' AND unit_id = u
         )
       )
    THEN RETURN true; END IF;
  END IF;

  RETURN false;
END $$;

CREATE OR REPLACE FUNCTION public.care_role_needs_authorization(_creator uuid, _target public.care_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT public.has_role(_creator, 'admin'::public.app_role)
     AND NOT EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id=_creator AND role='gerente_geral')
     AND NOT EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id=_creator AND role='gerente_unidade')
     AND EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id=_creator AND role='lider')
$$;

-- ==================== RLS policies ====================

-- care_user_roles: self read; admin/gg full; unit managers read within unit
CREATE POLICY cur_self_read ON public.care_user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.care_is_admin_or_gg(auth.uid())
         OR (unit_id IS NOT NULL AND public.care_can_manage_unit(auth.uid(), unit_id)));
CREATE POLICY cur_admin_write ON public.care_user_roles FOR ALL TO authenticated
  USING (public.care_is_admin_or_gg(auth.uid()))
  WITH CHECK (public.care_is_admin_or_gg(auth.uid()));

-- care_invites
CREATE POLICY inv_read ON public.care_invites FOR SELECT TO authenticated
  USING (
    public.care_is_admin_or_gg(auth.uid())
    OR invited_by = auth.uid()
    OR (
      -- gerente_unidade vê convites cujas unidades incluem alguma sua
      EXISTS(
        SELECT 1 FROM public.care_user_roles r
         WHERE r.user_id=auth.uid()
           AND r.role IN ('gerente_unidade','lider')
           AND r.unit_id = ANY(care_invites.unit_ids)
      )
    )
  );
CREATE POLICY inv_insert ON public.care_invites FOR INSERT TO authenticated
  WITH CHECK (invited_by = auth.uid() AND public.care_can_create_role(auth.uid(), role, unit_ids));
CREATE POLICY inv_update_admin ON public.care_invites FOR UPDATE TO authenticated
  USING (public.care_is_admin_or_gg(auth.uid()) OR invited_by = auth.uid())
  WITH CHECK (public.care_is_admin_or_gg(auth.uid()) OR invited_by = auth.uid());

-- ==================== RLS on Care tables ====================

-- Catalog tables: SELECT admin/gg; WRITE admin
DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['care_products','care_brands','care_models','care_muscle_groups','care_product_muscle_groups','care_selection_systems','care_load_maintenance']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t||'_read', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t||'_write', t);
    -- Also drop existing policies with the old names
    EXECUTE format('DO $$ DECLARE p record; BEGIN FOR p IN SELECT policyname FROM pg_policies WHERE schemaname=''public'' AND tablename=%L LOOP EXECUTE format(''DROP POLICY %%I ON public.%%I'', p.policyname, %L); END LOOP; END $$;', t, t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.care_can_see_catalog(auth.uid()))', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.care_can_edit_catalog(auth.uid())) WITH CHECK (public.care_can_edit_catalog(auth.uid()))', t||'_write', t);
  END LOOP;
END $do$;

-- care_units: SELECT if can access; WRITE admin/gg
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='care_units' LOOP
    EXECUTE format('DROP POLICY %I ON public.care_units', p.policyname);
  END LOOP;
END $$;
CREATE POLICY care_units_read ON public.care_units FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) AND public.care_can_access_unit(auth.uid(), id));
CREATE POLICY care_units_write ON public.care_units FOR ALL TO authenticated
  USING (public.care_is_admin_or_gg(auth.uid()))
  WITH CHECK (public.care_is_admin_or_gg(auth.uid()));

-- care_machines, care_floorplans, care_unit_seq, care_occurrences: unit-scoped
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname, tablename FROM pg_policies
   WHERE schemaname='public' AND tablename IN ('care_machines','care_floorplans','care_unit_seq','care_occurrences') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- machines
CREATE POLICY care_machines_read ON public.care_machines FOR SELECT TO authenticated
  USING (public.care_can_access_unit(auth.uid(), unit_id));
CREATE POLICY care_machines_write ON public.care_machines FOR ALL TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id))
  WITH CHECK (public.care_can_manage_unit(auth.uid(), unit_id));

-- floorplans
CREATE POLICY care_floorplans_read ON public.care_floorplans FOR SELECT TO authenticated
  USING (public.care_can_access_unit(auth.uid(), unit_id));
CREATE POLICY care_floorplans_write ON public.care_floorplans FOR ALL TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id))
  WITH CHECK (public.care_can_manage_unit(auth.uid(), unit_id));

-- unit_seq (internal counter)
CREATE POLICY care_unit_seq_read ON public.care_unit_seq FOR SELECT TO authenticated
  USING (public.care_can_access_unit(auth.uid(), unit_id));
CREATE POLICY care_unit_seq_write ON public.care_unit_seq FOR ALL TO authenticated
  USING (public.care_can_manage_unit(auth.uid(), unit_id))
  WITH CHECK (public.care_can_manage_unit(auth.uid(), unit_id));

-- occurrences: all roles in unit can insert (reportar), managers can update lifecycle
CREATE POLICY care_occ_read ON public.care_occurrences FOR SELECT TO authenticated
  USING (
    EXISTS(SELECT 1 FROM public.care_machines m
            WHERE m.id = care_occurrences.machine_id
              AND public.care_can_access_unit(auth.uid(), m.unit_id))
  );
CREATE POLICY care_occ_insert ON public.care_occurrences FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS(SELECT 1 FROM public.care_machines m
            WHERE m.id = care_occurrences.machine_id
              AND public.care_can_access_unit(auth.uid(), m.unit_id))
  );
CREATE POLICY care_occ_update ON public.care_occurrences FOR UPDATE TO authenticated
  USING (
    EXISTS(SELECT 1 FROM public.care_machines m
            WHERE m.id = care_occurrences.machine_id
              AND public.care_can_manage_unit(auth.uid(), m.unit_id))
  );
CREATE POLICY care_occ_delete ON public.care_occurrences FOR DELETE TO authenticated
  USING (
    EXISTS(SELECT 1 FROM public.care_machines m
            WHERE m.id = care_occurrences.machine_id
              AND public.care_is_admin_or_gg(auth.uid()))
  );

-- ==================== Finalize invite trigger ====================
-- When a new profile appears (signup accepted), attach any pending invites for that email
CREATE OR REPLACE FUNCTION public.tg_care_finalize_invite()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv record;
  u uuid;
BEGIN
  FOR inv IN
    SELECT * FROM public.care_invites
     WHERE lower(email) = lower(NEW.email)
       AND status = 'sent'
  LOOP
    IF inv.role = 'gerente_geral' THEN
      INSERT INTO public.care_user_roles (user_id, role, unit_id, created_by)
      VALUES (NEW.id, 'gerente_geral', NULL, inv.invited_by)
      ON CONFLICT DO NOTHING;
    ELSE
      FOREACH u IN ARRAY inv.unit_ids LOOP
        INSERT INTO public.care_user_roles (user_id, role, unit_id, created_by)
        VALUES (NEW.id, inv.role, u, inv.invited_by)
        ON CONFLICT DO NOTHING;
      END LOOP;
    END IF;
    UPDATE public.care_invites
       SET status='accepted', accepted_user_id=NEW.id, accepted_at=now()
     WHERE id = inv.id;
  END LOOP;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS care_finalize_invite ON public.profiles;
CREATE TRIGGER care_finalize_invite AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_care_finalize_invite();

-- ==================== Business RPCs ====================

CREATE OR REPLACE FUNCTION public.care_authorize_invite(_invite_id uuid)
RETURNS public.care_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.care_invites;
BEGIN
  IF NOT public.care_is_admin_or_gg(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.care_invites
     SET authorized_by = auth.uid(), authorized_at = now(), status='sent'
   WHERE id = _invite_id AND status='pending_auth'
   RETURNING * INTO r;
  IF r IS NULL THEN RAISE EXCEPTION 'convite não encontrado'; END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.care_deny_invite(_invite_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.care_is_admin_or_gg(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.care_invites
     SET status='denied', denial_reason=_reason
   WHERE id=_invite_id AND status IN ('pending_auth','sent');
END $$;

CREATE OR REPLACE FUNCTION public.care_cancel_invite(_invite_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.care_invites
     SET status='canceled'
   WHERE id=_invite_id
     AND (invited_by = auth.uid() OR public.care_is_admin_or_gg(auth.uid()))
     AND status IN ('pending_auth','sent');
END $$;

CREATE OR REPLACE FUNCTION public.care_mark_invite_sent(_invite_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.care_invites SET status='sent' WHERE id=_invite_id AND status='pending_auth' AND authorized_by IS NOT NULL;
$$;
