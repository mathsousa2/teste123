
-- 1. Tabela user_units
CREATE TABLE public.user_units (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE(user_id, unit_id)
);
CREATE INDEX user_units_user_idx ON public.user_units(user_id);
CREATE INDEX user_units_unit_idx ON public.user_units(unit_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_units TO authenticated;
GRANT ALL ON public.user_units TO service_role;

ALTER TABLE public.user_units ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage user_units" ON public.user_units
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Users read own user_units" ON public.user_units
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 2. Funções de checagem
CREATE OR REPLACE FUNCTION public.user_can_see_all_units(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.has_role(_user_id, 'admin'::public.app_role) $$;

CREATE OR REPLACE FUNCTION public.can_access_unit(_user_id uuid, _unit_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin'::public.app_role)
    OR EXISTS(SELECT 1 FROM public.user_units WHERE user_id = _user_id AND unit_id = _unit_id)
$$;

REVOKE EXECUTE ON FUNCTION public.user_can_see_all_units(uuid) FROM public;
REVOKE EXECUTE ON FUNCTION public.can_access_unit(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.user_can_see_all_units(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_unit(uuid, text) TO authenticated, service_role;

-- 3. Limpar políticas antigas e recriar consolidadas com filtro por unidade
-- monthly_entries
DROP POLICY IF EXISTS "Managers and admins write entries" ON public.monthly_entries;
DROP POLICY IF EXISTS "Signed-in users read entries" ON public.monthly_entries;
DROP POLICY IF EXISTS "approved_read" ON public.monthly_entries;
DROP POLICY IF EXISTS "approved_write" ON public.monthly_entries;

CREATE POLICY "entries_read" ON public.monthly_entries
  FOR SELECT TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (
        (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'viewer'::public.app_role))
        AND public.can_access_unit(auth.uid(), unit_id)
      )
    )
  );

CREATE POLICY "entries_write" ON public.monthly_entries
  FOR ALL TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  )
  WITH CHECK (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  );

-- extras
DROP POLICY IF EXISTS "Managers and admins write extras" ON public.extras;
DROP POLICY IF EXISTS "Signed-in users read extras" ON public.extras;
DROP POLICY IF EXISTS "approved_read" ON public.extras;
DROP POLICY IF EXISTS "approved_write" ON public.extras;

CREATE POLICY "extras_read" ON public.extras
  FOR SELECT TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (
        (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'viewer'::public.app_role))
        AND public.can_access_unit(auth.uid(), unit_id)
      )
    )
  );

CREATE POLICY "extras_write" ON public.extras
  FOR ALL TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  )
  WITH CHECK (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role) AND public.can_access_unit(auth.uid(), unit_id))
    )
  );

-- lease_adjustments (vinculado a extras.unit_id)
DROP POLICY IF EXISTS "Managers and admins write lease_adjustments" ON public.lease_adjustments;
DROP POLICY IF EXISTS "Signed-in users read lease_adjustments" ON public.lease_adjustments;
DROP POLICY IF EXISTS "approved_read" ON public.lease_adjustments;
DROP POLICY IF EXISTS "approved_write" ON public.lease_adjustments;

CREATE POLICY "lease_adj_read" ON public.lease_adjustments
  FOR SELECT TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR EXISTS (
        SELECT 1 FROM public.extras e
        WHERE e.id = lease_adjustments.extra_id
          AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'viewer'::public.app_role))
          AND public.can_access_unit(auth.uid(), e.unit_id)
      )
    )
  );

CREATE POLICY "lease_adj_write" ON public.lease_adjustments
  FOR ALL TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR EXISTS (
        SELECT 1 FROM public.extras e
        WHERE e.id = lease_adjustments.extra_id
          AND public.has_role(auth.uid(), 'manager'::public.app_role)
          AND public.can_access_unit(auth.uid(), e.unit_id)
      )
    )
  )
  WITH CHECK (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR EXISTS (
        SELECT 1 FROM public.extras e
        WHERE e.id = lease_adjustments.extra_id
          AND public.has_role(auth.uid(), 'manager'::public.app_role)
          AND public.can_access_unit(auth.uid(), e.unit_id)
      )
    )
  );

-- 4. approve_user com unidades obrigatórias
CREATE OR REPLACE FUNCTION public.approve_user_with_units(target uuid, _role public.app_role, _unit_ids text[])
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _role <> 'admin'::public.app_role AND (_unit_ids IS NULL OR array_length(_unit_ids, 1) IS NULL) THEN
    RAISE EXCEPTION 'É necessário selecionar pelo menos uma unidade';
  END IF;

  UPDATE public.profiles
    SET status='approved', approved_at=now(), approved_by=auth.uid(), denial_reason=NULL
    WHERE id=target;

  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);

  DELETE FROM public.user_units WHERE user_id=target;
  IF _unit_ids IS NOT NULL THEN
    INSERT INTO public.user_units (user_id, unit_id, created_by)
    SELECT target, u, auth.uid() FROM unnest(_unit_ids) AS u
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[]) FROM public;
GRANT EXECUTE ON FUNCTION public.approve_user_with_units(uuid, public.app_role, text[]) TO authenticated, service_role;

-- 5. set_user_units (admin edita unidades a qualquer momento)
CREATE OR REPLACE FUNCTION public.set_user_units(target uuid, _unit_ids text[])
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.user_units WHERE user_id=target;
  IF _unit_ids IS NOT NULL THEN
    INSERT INTO public.user_units (user_id, unit_id, created_by)
    SELECT target, u, auth.uid() FROM unnest(_unit_ids) AS u
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.set_user_units(uuid, text[]) FROM public;
GRANT EXECUTE ON FUNCTION public.set_user_units(uuid, text[]) TO authenticated, service_role;
