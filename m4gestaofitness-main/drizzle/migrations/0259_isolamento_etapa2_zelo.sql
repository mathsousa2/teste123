-- 0259 · Isolamento etapa 2, parte 2e: Zelo. Oito regras do Zelo deixavam passar quem é «admin ou gerente geral»
-- (care_is_admin_or_gg, que inclui o admin GLOBAL da M4) em qualquer unidade. Agora esse atalho só vale na unidade
-- do mesmo cliente (m4_mesmo_cliente_care, D-34). care_can_access_unit / care_can_manage_unit já conferem o cliente
-- (0254). O catálogo comum (care_can_edit_catalog) e as regras de manutenção padrão seguem da plataforma.
-- Expressões copiadas de produção (13/12), uma troca por ocorrência. Nada é apagado.


alter policy "inv_read" on public.care_invites
  using (((care_is_admin_or_gg(auth.uid()) AND cardinality(care_invites.unit_ids) > 0 AND NOT EXISTS (SELECT 1 FROM unnest(care_invites.unit_ids) x(u) WHERE NOT m4_mesmo_cliente_care(auth.uid(), x.u))) OR (invited_by = auth.uid()) OR (EXISTS ( SELECT 1
   FROM care_user_roles r
  WHERE ((r.user_id = auth.uid()) AND (r.role = ANY (ARRAY['gerente_unidade'::care_role, 'lider'::care_role])) AND (r.unit_id = ANY (care_invites.unit_ids)))))));

alter policy "inv_update_admin" on public.care_invites
  using (((care_is_admin_or_gg(auth.uid()) AND cardinality(care_invites.unit_ids) > 0 AND NOT EXISTS (SELECT 1 FROM unnest(care_invites.unit_ids) x(u) WHERE NOT m4_mesmo_cliente_care(auth.uid(), x.u))) OR (invited_by = auth.uid())))
  with check ((((care_is_admin_or_gg(auth.uid()) AND cardinality(care_invites.unit_ids) > 0 AND NOT EXISTS (SELECT 1 FROM unnest(care_invites.unit_ids) x(u) WHERE NOT m4_mesmo_cliente_care(auth.uid(), x.u))) OR (invited_by = auth.uid())) AND care_can_create_role(auth.uid(), role, unit_ids)));

alter policy "Care managers can update requests" on public.care_access_requests
  using (((care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), care_access_requests.unit_id)) OR (EXISTS ( SELECT 1
   FROM care_user_roles
  WHERE ((care_user_roles.user_id = auth.uid()) AND (care_user_roles.unit_id = care_access_requests.unit_id) AND (care_user_roles.role = ANY (ARRAY['gerente_unidade'::care_role, 'lider'::care_role])))))));

alter policy "Care managers can view requests" on public.care_access_requests
  using (((care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), care_access_requests.unit_id)) OR (EXISTS ( SELECT 1
   FROM care_user_roles
  WHERE ((care_user_roles.user_id = auth.uid()) AND (care_user_roles.unit_id = care_access_requests.unit_id) AND (care_user_roles.role = ANY (ARRAY['gerente_unidade'::care_role, 'lider'::care_role])))))));

alter policy "cds_gestao_read" on public.care_device_sync
  using (((care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), care_device_sync.unit_id)) OR ((unit_id IS NOT NULL) AND care_can_manage_unit(auth.uid(), unit_id))));

alter policy "care_maintenance_events_insert" on public.care_maintenance_events
  with check (((done_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM care_machines m
  WHERE ((m.id = care_maintenance_events.machine_id) AND ((care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), m.unit_id)) OR care_can_manage_unit(auth.uid(), m.unit_id) OR (EXISTS ( SELECT 1
           FROM care_user_roles r
          WHERE ((r.user_id = auth.uid()) AND (r.unit_id = m.unit_id) AND (r.role = 'tecnico'::care_role))))))))));

alter policy "care_occ_delete" on public.care_occurrences
  using ((EXISTS ( SELECT 1
   FROM care_machines m
  WHERE ((m.id = care_occurrences.machine_id) AND (care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), m.unit_id))))));

alter policy "care_tecnico_agenda_read" on public.care_tecnico_agenda
  using (((care_is_admin_or_gg(auth.uid()) AND m4_mesmo_cliente_care(auth.uid(), care_tecnico_agenda.unit_id)) OR (user_id = auth.uid()) OR care_can_access_unit(auth.uid(), unit_id)));

-- care_can_create_role (também corrige defeito antigo: a variável «u» declarada e sem uso deixava o caminho do
-- gerente de unidade travar com «column reference u is ambiguous»): o admin da plataforma e o «gerente geral» antigos só criam papel em unidades do MESMO cliente.
CREATE OR REPLACE FUNCTION public.care_can_create_role(_creator uuid, _target care_role, _unit_ids uuid[])
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  is_admin boolean;
  is_gg boolean;
BEGIN
  is_admin := public.has_role(_creator, 'admin'::public.app_role);
  IF is_admin THEN RETURN NOT EXISTS (SELECT 1 FROM unnest(coalesce(_unit_ids, '{}'::uuid[])) AS x WHERE NOT public.m4_mesmo_cliente_care(_creator, x)); END IF;

  is_gg := EXISTS(SELECT 1 FROM public.care_user_roles WHERE user_id = _creator AND role='gerente_geral');
  IF is_gg THEN
    RETURN _target IN ('gerente_unidade','lider','tecnico','professor','estagiario') AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(_unit_ids, '{}'::uuid[])) AS x WHERE NOT public.m4_mesmo_cliente_care(_creator, x));
  END IF;

  IF _target IN ('lider','tecnico','professor','estagiario') THEN
    IF _unit_ids IS NULL OR array_length(_unit_ids,1) IS NULL THEN RETURN false; END IF;
    IF EXISTS(SELECT 1 FROM care_user_roles WHERE user_id=_creator AND role='gerente_unidade')
       AND NOT EXISTS(
         SELECT u FROM unnest(_unit_ids) AS u
         WHERE NOT EXISTS(
           SELECT 1 FROM care_user_roles
            WHERE user_id=_creator AND role='gerente_unidade' AND unit_id = u
         )
       )
    THEN RETURN true; END IF;

    IF _target IN ('tecnico','professor','estagiario')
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
END $function$;
