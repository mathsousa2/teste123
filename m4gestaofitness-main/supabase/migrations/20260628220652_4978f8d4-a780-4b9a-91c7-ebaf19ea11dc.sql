
-- Etapa 1: fila de aprovação + RLS endurecida

-- 1) Enum de status
DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('pending','approved','denied','suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) Colunas em profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status public.account_status NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS requested_role public.app_role,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS denial_reason text;

-- 3) Backfill: quem já tem papel em user_roles é tratado como approved; espelhar email
UPDATE public.profiles p
SET status = 'approved',
    approved_at = COALESCE(p.approved_at, now())
WHERE EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id);

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE u.id = p.id AND (p.email IS NULL OR p.email = '');

-- 4) is_approved()
CREATE OR REPLACE FUNCTION public.is_approved(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = _user_id AND status='approved') $$;
REVOKE EXECUTE ON FUNCTION public.is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved(uuid) TO authenticated, service_role;

-- 5) Trigger handle_new_user — pending por padrão, primeiro vira admin aprovado
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _is_first boolean;
  _name text;
BEGIN
  _name := COALESCE(
    NEW.raw_user_meta_data->>'display_name',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email,'@',1)
  );
  SELECT NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='admin') INTO _is_first;

  INSERT INTO public.profiles (id, display_name, email, status, approved_at)
  VALUES (
    NEW.id, _name, NEW.email,
    CASE WHEN _is_first THEN 'approved'::public.account_status ELSE 'pending'::public.account_status END,
    CASE WHEN _is_first THEN now() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  IF _is_first THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

-- garantir trigger ligado
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6) RPCs admin
CREATE OR REPLACE FUNCTION public.approve_user(target uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.profiles
    SET status='approved', approved_at=now(), approved_by=auth.uid(), denial_reason=NULL
    WHERE id=target;
  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);
END $$;

CREATE OR REPLACE FUNCTION public.deny_user(target uuid, reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.profiles SET status='denied', denial_reason=reason WHERE id=target;
  DELETE FROM public.user_roles WHERE user_id=target;
END $$;

CREATE OR REPLACE FUNCTION public.change_user_role(target uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);
END $$;

CREATE OR REPLACE FUNCTION public.revoke_user(target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.profiles SET status='suspended' WHERE id=target;
  DELETE FROM public.user_roles WHERE user_id=target;
END $$;

REVOKE EXECUTE ON FUNCTION public.approve_user(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.deny_user(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.change_user_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.revoke_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_user(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deny_user(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.change_user_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_user(uuid) TO authenticated;

-- 7) RLS endurecida em tabelas de dado
-- monthly_entries
DROP POLICY IF EXISTS "auth read entries" ON public.monthly_entries;
DROP POLICY IF EXISTS "manager write entries" ON public.monthly_entries;
DROP POLICY IF EXISTS approved_read ON public.monthly_entries;
DROP POLICY IF EXISTS approved_write ON public.monthly_entries;
CREATE POLICY approved_read ON public.monthly_entries FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'viewer')
  ));
CREATE POLICY approved_write ON public.monthly_entries FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')))
  WITH CHECK (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')));

-- extras
DROP POLICY IF EXISTS "auth read extras" ON public.extras;
DROP POLICY IF EXISTS "manager write extras" ON public.extras;
DROP POLICY IF EXISTS approved_read ON public.extras;
DROP POLICY IF EXISTS approved_write ON public.extras;
CREATE POLICY approved_read ON public.extras FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'viewer')
  ));
CREATE POLICY approved_write ON public.extras FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')))
  WITH CHECK (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')));

-- lease_adjustments
DROP POLICY IF EXISTS "auth read leases" ON public.lease_adjustments;
DROP POLICY IF EXISTS "manager write leases" ON public.lease_adjustments;
DROP POLICY IF EXISTS approved_read ON public.lease_adjustments;
DROP POLICY IF EXISTS approved_write ON public.lease_adjustments;
CREATE POLICY approved_read ON public.lease_adjustments FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'viewer')
  ));
CREATE POLICY approved_write ON public.lease_adjustments FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')))
  WITH CHECK (public.is_approved(auth.uid()) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')));

-- units
DROP POLICY IF EXISTS "auth read units" ON public.units;
DROP POLICY IF EXISTS "admin write units" ON public.units;
DROP POLICY IF EXISTS approved_read ON public.units;
DROP POLICY IF EXISTS admin_write ON public.units;
CREATE POLICY approved_read ON public.units FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'viewer')
  ));
CREATE POLICY admin_write ON public.units FOR ALL TO authenticated
  USING (public.is_approved(auth.uid()) AND public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.is_approved(auth.uid()) AND public.has_role(auth.uid(),'admin'));

-- profiles: usuário lê próprio; admin lê todos; admin pode atualizar todos (via RPC)
DROP POLICY IF EXISTS "users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "users update own profile" ON public.profiles;
DROP POLICY IF EXISTS profile_self_read ON public.profiles;
DROP POLICY IF EXISTS profile_admin_read ON public.profiles;
DROP POLICY IF EXISTS profile_self_update ON public.profiles;
CREATE POLICY profile_self_read ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY profile_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
