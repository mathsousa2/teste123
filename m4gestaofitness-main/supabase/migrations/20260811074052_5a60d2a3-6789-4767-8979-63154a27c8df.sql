-- (c) documentar
COMMENT ON FUNCTION public.is_approved(uuid) IS
  'CONTA (nao modulo): responde apenas se a pessoa pode entrar no sistema (profiles.status = approved). Nao implica acesso ao Finance nem ao Care. Para acesso ao Finance use public.has_finance_access(uuid); para o Care use os papeis em care_user_roles.';

-- (d) acesso ao modulo Finance = conta ativa + papel do Finance
CREATE OR REPLACE FUNCTION public.has_finance_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_approved(_user_id)
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
COMMENT ON FUNCTION public.has_finance_access(uuid) IS
  'ACESSO AO MODULO FINANCE: conta aprovada E papel em user_roles.';

-- politicas que concediam acesso so por conta aprovada
DROP POLICY IF EXISTS "row_order read" ON public.row_order;
CREATE POLICY "row_order read" ON public.row_order
  FOR SELECT TO authenticated
  USING (public.has_finance_access(auth.uid()));

DROP POLICY IF EXISTS "row_order write" ON public.row_order;
CREATE POLICY "row_order write" ON public.row_order
  FOR ALL TO authenticated
  USING (public.has_finance_access(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_finance_access(auth.uid()) AND public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "resultado_congelado_select_authenticated" ON public.resultado_congelado;
CREATE POLICY "resultado_congelado_select_authenticated" ON public.resultado_congelado
  FOR SELECT TO authenticated
  USING (public.has_finance_access(auth.uid()) AND public.can_access_unit(auth.uid(), unit_id));

DROP POLICY IF EXISTS "sinonimos_select_aprovados" ON public.finance_ia_sinonimos;
CREATE POLICY "sinonimos_select_aprovados" ON public.finance_ia_sinonimos
  FOR SELECT TO authenticated
  USING (public.has_finance_access(auth.uid()));

-- (a) revogar acesso ao Finance: remove o papel, NAO mexe em profiles.status
CREATE OR REPLACE FUNCTION public.revoke_finance_access(target uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF target = auth.uid() THEN
    RAISE EXCEPTION 'nao e possivel remover o proprio acesso';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = target;
  DELETE FROM public.user_units WHERE user_id = target;
END $$;
COMMENT ON FUNCTION public.revoke_finance_access(uuid) IS
  'Remove o acesso da pessoa ao modulo Finance (papel + unidades). Nao altera profiles.status: a conta e o acesso ao Care continuam intactos.';

-- (b) suporte a UI: em quais modulos a pessoa tem papel
CREATE OR REPLACE FUNCTION public.admin_user_modules()
RETURNS TABLE(user_id uuid, has_finance boolean, has_care boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id,
         EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id),
         EXISTS(SELECT 1 FROM public.care_user_roles c WHERE c.user_id = p.id)
    FROM public.profiles p
   WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
$$;

COMMENT ON FUNCTION public.revoke_user(uuid) IS
  'CONTA: suspende a conta inteira (bloqueia Care e Finance). Para remover apenas o Finance use revoke_finance_access().';