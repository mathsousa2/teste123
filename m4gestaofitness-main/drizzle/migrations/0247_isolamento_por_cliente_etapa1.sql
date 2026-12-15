-- 0247 — Isolamento por cliente, etapa 1 (planta da Fase 1, decisões D-8 e D-17; pasta «M4 · Estrutura da plataforma»).
--
-- O problema, MEDIDO no banco de teste em 12/12/2026 com um segundo cliente fictício («teste»):
--   • m4_pode deixava diretor/diretor_financeiro passar em QUALQUER unidade de QUALQUER cliente;
--   • regras que só olham o papel («é diretor em algum lugar?») liberavam a tabela inteira:
--     o diretor do outro cliente via e podia APAGAR contratos da Gaviões (legal_contratos_apagar),
--     e qualquer conta aprovada lia m4_empresas / m4_unidades / care_units de todos os clientes.
--
-- A correção: «mesmo cliente». Toda regra de tabela de cliente que só olhava o papel passa a exigir que a linha
-- seja do cliente do usuário (pela unidade da linha). Admin da M4 continua vendo tudo (suporte; registro e
-- autorização vêm na etapa 2). Cliente = m4_empresas (campo interno, D-8).
--
-- Fica para a etapa 2 (anotado na pasta): row_order e finance_ia_sinonimos (estrutura da DRE, hoje comum a todos;
-- vira por cliente na obra do plano de contas) e care_maintenance_rules* (regras de manutenção, hoje comuns).
--
-- Reverter: recriar m4_pode com a linha «or a.cargo in ('diretor','diretor_financeiro')» e as policies com o texto
-- anterior (ver o bloco «antes» de cada alter abaixo); drop das 3 funções m4_mesmo_cliente*.

-- 1) Funções «mesmo cliente» ----------------------------------------------------------------------------------------
create or replace function public.m4_mesmo_cliente(_uid uuid, _empresa text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _empresa is not null and (
       public.has_role(_uid, 'admin'::public.app_role)
    or exists (select 1
                 from public.m4_atuacoes a
                 join public.profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
                where a.user_id = _uid and a.empresa_id = _empresa)
  )
$$;
comment on function public.m4_mesmo_cliente(uuid, text) is 'O usuário pertence a este cliente (m4_empresas.id)? Admin da M4 sempre sim. 0247.';

create or replace function public.m4_mesmo_cliente_legal(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.has_role(_uid, 'admin'::public.app_role)
      or exists (select 1 from public.m4_unidades u
                  where u.legal_unit_id = _unit and public.m4_mesmo_cliente(_uid, u.empresa_id))
$$;
comment on function public.m4_mesmo_cliente_legal(uuid, text) is 'A unidade (código antigo de units: rdp/ari/tai) é do cliente do usuário? 0247.';

create or replace function public.m4_mesmo_cliente_care(_uid uuid, _care_unit uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.has_role(_uid, 'admin'::public.app_role)
      or exists (select 1 from public.m4_unidades u
                  where u.care_unit_id = _care_unit and public.m4_mesmo_cliente(_uid, u.empresa_id))
$$;
comment on function public.m4_mesmo_cliente_care(uuid, uuid) is 'A unidade do Zelo (care_units.id) é do cliente do usuário? 0247.';

revoke execute on function public.m4_mesmo_cliente(uuid, text)       from public, anon;
revoke execute on function public.m4_mesmo_cliente_legal(uuid, text) from public, anon;
revoke execute on function public.m4_mesmo_cliente_care(uuid, uuid)  from public, anon;
grant  execute on function public.m4_mesmo_cliente(uuid, text)       to authenticated, service_role;
grant  execute on function public.m4_mesmo_cliente_legal(uuid, text) to authenticated, service_role;
grant  execute on function public.m4_mesmo_cliente_care(uuid, uuid)  to authenticated, service_role;

-- 2) m4_pode: diretor só nas unidades do PRÓPRIO cliente --------------------------------------------------------------
-- Antes havia «or a.cargo in ('diretor','diretor_financeiro')», que passava em qualquer unidade. O cargo diretor
-- tem escopo 'empresa', então a linha seguinte (escopo empresa → unidade do mesmo cliente) já o cobre.
-- Mesma assinatura e mesmo retorno: create or replace preserva a ACL.
create or replace function public.m4_pode(_uid uuid, _frentes text[], _niveis text[], _cargos text[] default null::text[], _unidade uuid default null::uuid)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (
    select 1
      from public.m4_atuacoes a
      join public.m4_cargo_niveis n on n.cargo = a.cargo
                                   and n.frente = any(_frentes)
                                   and n.nivel = any(_niveis)
      join public.m4_cargos c on c.key = a.cargo
      join public.profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
     where a.user_id = _uid
       and (_cargos is null or a.cargo = any(_cargos))
       and (
            _unidade is null
         or ((c.escopo = 'empresa' or a.todas_unidades)
             and exists (select 1 from public.m4_unidades u where u.id = _unidade and u.empresa_id = a.empresa_id))
         or exists (select 1 from public.m4_atuacao_unidades x where x.atuacao_id = a.id and x.unidade_id = _unidade)
       )
  )
$function$;

-- 3) Cadastros: empresas e unidades só do próprio cliente --------------------------------------------------------------
-- antes: using (is_approved(auth.uid()))
alter policy m4_empresas_ler on public.m4_empresas
  using (public.is_approved(auth.uid()) and public.m4_mesmo_cliente(auth.uid(), id));
-- antes: using (is_approved(auth.uid()))
alter policy m4_unidades_ler on public.m4_unidades
  using (public.is_approved(auth.uid()) and public.m4_mesmo_cliente(auth.uid(), empresa_id));

-- antes: using (care_can_access_unit(auth.uid(), id) OR is_approved(auth.uid()))
alter policy care_units_read on public.care_units
  using (public.care_can_access_unit(auth.uid(), id)
         or (public.is_approved(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), id)));
-- antes: using/check (care_is_admin_or_gg(auth.uid()))
alter policy care_units_write on public.care_units
  using (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), id))
  with check (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), id));

-- 4) Zelo -------------------------------------------------------------------------------------------------------------
-- antes: using/check (care_is_admin_or_gg(auth.uid()))
alter policy cur_admin_write on public.care_user_roles
  using (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), unit_id))
  with check (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), unit_id));
-- antes: using ((user_id = auth.uid()) OR care_is_admin_or_gg(auth.uid()) OR ((unit_id IS NOT NULL) AND care_can_manage_unit(auth.uid(), unit_id)))
alter policy cur_self_read on public.care_user_roles
  using ((user_id = auth.uid())
         or (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), unit_id))
         or ((unit_id is not null) and public.care_can_manage_unit(auth.uid(), unit_id)));
-- antes: with check (care_is_admin_or_gg(auth.uid()))
alter policy coa_insert on public.care_occurrence_audit
  with check (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), unit_id));
-- antes: using (care_is_admin_or_gg(auth.uid()))
alter policy csr_delete on public.care_supply_requests
  using (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), unit_id));

-- 5) Acordo -----------------------------------------------------------------------------------------------------------
-- antes: using (legal_direcao(auth.uid()))
alter policy legal_contratos_apagar on public.legal_contratos
  using (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id));
-- antes: with check (legal_direcao(auth.uid()))
alter policy legal_correcoes_lancar on public.legal_correcoes
  with check (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id));
-- antes: using/check (legal_direcao(auth.uid()))
alter policy legal_correcoes_desfazer on public.legal_correcoes
  using (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id))
  with check (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id));
-- antes: using (legal_ve_finance(auth.uid(), unit_id) OR has_role(auth.uid(), 'diretor'::app_role))
alter policy legal_correcoes_ler on public.legal_correcoes
  using (public.legal_ve_finance(auth.uid(), unit_id)
         or (public.has_role(auth.uid(), 'diretor'::public.app_role) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id)));
-- antes: using (legal_direcao(auth.uid()))
alter policy legal_documentos_apagar on public.legal_documentos
  using (public.legal_direcao(auth.uid())
         and public.m4_mesmo_cliente_legal(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));
-- antes: using (legal_direcao(auth.uid()))
alter policy legal_ia_uso_ler on public.legal_ia_uso
  using (public.legal_direcao(auth.uid())
         and public.m4_mesmo_cliente_legal(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));
-- antes: using (legal_direcao(auth.uid()))
alter policy legal_invites_ler on public.legal_invites
  using (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id));
-- antes: with check (legal_direcao(auth.uid()) AND (convidado_por = auth.uid()) AND (status = 'pendente'::text))
alter policy legal_invites_convidar on public.legal_invites
  with check (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id)
              and (convidado_por = auth.uid()) and (status = 'pendente'::text));
-- antes: using/check (legal_direcao(auth.uid()))
alter policy legal_user_roles_direcao on public.legal_user_roles
  using (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id))
  with check (public.legal_direcao(auth.uid()) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id));

-- 6) Zelo: «acesso à unidade» do gestor geral só no próprio cliente ----------------------------------------------------
-- care_is_admin_or_gg responde «é gestor em algum lugar?»; dentro de care_can_access_unit ele liberava QUALQUER
-- unidade do Zelo (medido: Diretor B passava em RDP). Mesma assinatura: create or replace preserva a ACL.
-- antes: public.care_is_admin_or_gg(_uid) sozinho no primeiro «or».
create or replace function public.care_can_access_unit(_uid uuid, _unit_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select public.care_actor_ativo(_uid) and (
       (public.care_is_admin_or_gg(_uid) and public.m4_mesmo_cliente_care(_uid, _unit_id))
    or exists (select 1 from public.care_user_roles where user_id = _uid and unit_id = _unit_id)
    or exists (select 1 from public.m4_unidades u where u.care_unit_id = _unit_id
                and public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'], null, u.id))
  )
$function$;

-- 7) Mesma forma em mais três funções que recebem unidade ------------------------------------------------------------
-- (busca no banco por funções com parâmetro de unidade que usam um papel «em algum lugar»; 3 achadas.)

-- care_can_manage_unit — antes: public.care_is_admin_or_gg(_uid) sozinho no primeiro «or».
create or replace function public.care_can_manage_unit(_uid uuid, _unit_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select public.care_actor_ativo(_uid) and (
       (public.care_is_admin_or_gg(_uid) and public.m4_mesmo_cliente_care(_uid, _unit_id))
    or exists (select 1 from public.care_user_roles
                where user_id = _uid and unit_id = _unit_id and role in ('gerente_unidade','lider'))
    or exists (select 1 from public.m4_unidades u where u.care_unit_id = _unit_id
                and public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'],
                                   array['diretor_operacoes','gerente_unidade','gerente_manutencao'], u.id))
  )
$function$;

-- care_has_role — antes: 'gerente_geral' respondia care_is_admin_or_gg(_uid) mesmo com unidade informada.
create or replace function public.care_has_role(_uid uuid, _role care_role, _unit_id uuid default null::uuid)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (
    select 1 from public.care_user_roles
     where user_id = _uid and role = _role
       and (_unit_id is null or unit_id = _unit_id or unit_id is null)
  )
  or case _role
       when 'gerente_geral' then public.care_is_admin_or_gg(_uid)
                                 and (_unit_id is null or public.m4_mesmo_cliente_care(_uid, _unit_id))
       when 'gerente_unidade' then
         case when _unit_id is null
              then public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'], array['diretor_operacoes','gerente_unidade','gerente_manutencao'])
              else public.care_can_manage_unit(_uid, _unit_id) end
       else exists (
         select 1 from public.m4_unidades u
          where (_unit_id is null or u.care_unit_id = _unit_id)
            and u.care_unit_id is not null
            and public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'],
                  case _role
                    when 'tecnico'    then array['tecnico_manutencao','auxiliar_manutencao']
                    when 'professor'  then array['professor_musculacao']
                    when 'estagiario' then array['estagiario_musculacao']
                    else array[]::text[] end,
                  u.id))
     end
$function$;

-- legal_conceder_papel — antes: a direção de QUALQUER cliente podia apagar os papéis de qualquer pessoa,
-- conceder papel em unidade de outro cliente e conceder o 'admin' global do Acordo.
-- Agora: 'admin' (enxerga todas as unidades de todos os clientes) só o admin da M4 concede; as unidades têm de
-- ser do cliente de quem concede; e só se apagam os papéis da pessoa nas unidades do cliente de quem concede.
create or replace function public.legal_conceder_papel(_alvo uuid, _role legal_role, _unit_ids text[])
returns void language plpgsql security definer set search_path to 'public' as $function$
declare _uid uuid; _u text;
begin
  _uid := auth.uid();
  if _uid is null then
    raise exception 'e preciso estar autenticado';
  end if;

  if not public.legal_direcao(_uid) then
    raise exception 'so a direcao do M4 Legal pode conceder acesso';
  end if;

  if _alvo is null then
    raise exception 'informe a pessoa que recebe o acesso';
  end if;

  if _role = 'admin' then
    if not public.has_role(_uid, 'admin'::public.app_role) then
      raise exception 'so o administrador da M4 concede o papel admin do M4 Legal';
    end if;
    if coalesce(cardinality(_unit_ids), 0) <> 0 then
      raise exception 'o administrador do M4 Legal enxerga todas as unidades — nao marque nenhuma';
    end if;
  else
    if coalesce(cardinality(_unit_ids), 0) < 1 then
      raise exception 'escolha ao menos uma unidade';
    end if;
    foreach _u in array _unit_ids loop
      if not public.m4_mesmo_cliente_legal(_uid, _u) then
        raise exception 'a unidade % nao e do seu cliente', _u;
      end if;
    end loop;
  end if;

  delete from public.legal_user_roles r
   where r.user_id = _alvo
     and (public.has_role(_uid, 'admin'::public.app_role)
          or (r.unit_id is not null and public.m4_mesmo_cliente_legal(_uid, r.unit_id)));

  if _role = 'admin' then
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    values (_alvo, _role, null, _uid)
    on conflict do nothing;
  else
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    select _alvo, _role, x, _uid from unnest(_unit_ids) as x
    on conflict do nothing;
  end if;
end;
$function$;
