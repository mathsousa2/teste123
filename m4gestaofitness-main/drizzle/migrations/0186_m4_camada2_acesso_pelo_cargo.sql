-- 0186 — Permissões unificadas, CAMADA 2: o acesso passa a ler cargo + atuação.
-- Decisão do Gustavo em 09/12/2026 («pode seguir com esse mapeamento»; o sistema
-- está em desenvolvimento, pode tocar nas funções antigas).
--
-- · m4_cargo_niveis: o PADRÃO DE ATUAÇÃO POR CARGO que o Gustavo preencheu
--   (~/Downloads/m4-padrao-cargo.json, 09/12) — nível por frente de módulo.
-- · m4_pode(): «esta pessoa, por algum cargo, tem este nível nesta frente
--   (nesta unidade)?». Diretor e Diretor financeiro valem em TODAS as unidades
--   de todas as empresas; cargo de escopo empresa e «todas_unidades» valem em
--   todas as unidades da empresa da atuação; senão, só nas unidades marcadas.
-- · As funções antigas (has_role, care_*, legal_*, can_access_unit,
--   has_finance_access) ficam com a MESMA assinatura e passam a ser
--   «regra antiga OU modelo novo». Nenhuma policy muda; nenhum dado é apagado.
--
-- Mapeamento aprovado (09/12):
--   Editar + direção (diretor, diretor_financeiro) → Contas diretor · Zelo gestão de tudo · Acordo direção
--   Editar + gestão (diretor_operacoes, gerente_unidade, gerente_manutencao) → gerente nas unidades marcadas
--   Editar + quem executa (técnico, auxiliar, professor, estagiário) → Zelo: registra e atende nas unidades dele
--   Ver → Contas só leitura (viewer) · Acordo só leitura · Zelo: não existe hoje (não libera)
--   Próprio → sem efeito por enquanto
-- Reversível: recriar as funções com o corpo antigo (está no git, 0001…0185).
set search_path = public;

create table if not exists public.m4_cargo_niveis (
  cargo  text not null references public.m4_cargos(key) on update cascade,
  frente text not null check (frente in ('contas','zelo_equipamentos','zelo_estrutura','equipe','insumo','acordo','alcance_comercial','alcance_marketing')),
  nivel  text not null check (nivel in ('proprio','ver','editar')),
  primary key (cargo, frente)
);
alter table public.m4_cargo_niveis enable row level security;
drop policy if exists m4_cargo_niveis_ler on public.m4_cargo_niveis;
create policy m4_cargo_niveis_ler on public.m4_cargo_niveis for select to authenticated using (true);
revoke all on public.m4_cargo_niveis from anon;
grant select on public.m4_cargo_niveis to authenticated;

insert into public.m4_cargo_niveis (cargo, frente, nivel) values
  ('diretor', 'contas', 'editar'),
  ('diretor', 'zelo_equipamentos', 'editar'),
  ('diretor', 'zelo_estrutura', 'editar'),
  ('diretor', 'equipe', 'editar'),
  ('diretor', 'insumo', 'editar'),
  ('diretor', 'acordo', 'editar'),
  ('diretor', 'alcance_comercial', 'editar'),
  ('diretor', 'alcance_marketing', 'editar'),
  ('diretor_financeiro', 'contas', 'editar'),
  ('diretor_financeiro', 'equipe', 'ver'),
  ('diretor_financeiro', 'insumo', 'editar'),
  ('diretor_financeiro', 'acordo', 'ver'),
  ('diretor_financeiro', 'alcance_comercial', 'ver'),
  ('diretor_financeiro', 'alcance_marketing', 'ver'),
  ('contador', 'contas', 'ver'),
  ('contador', 'equipe', 'ver'),
  ('contador', 'acordo', 'proprio'),
  ('diretor_operacoes', 'zelo_equipamentos', 'editar'),
  ('diretor_operacoes', 'zelo_estrutura', 'editar'),
  ('diretor_operacoes', 'equipe', 'editar'),
  ('diretor_operacoes', 'insumo', 'editar'),
  ('diretor_operacoes', 'acordo', 'editar'),
  ('diretor_operacoes', 'alcance_comercial', 'editar'),
  ('diretor_operacoes', 'alcance_marketing', 'editar'),
  ('gerente_unidade', 'zelo_equipamentos', 'editar'),
  ('gerente_unidade', 'zelo_estrutura', 'editar'),
  ('gerente_unidade', 'equipe', 'editar'),
  ('gerente_unidade', 'insumo', 'editar'),
  ('gerente_unidade', 'acordo', 'editar'),
  ('gerente_unidade', 'alcance_comercial', 'editar'),
  ('gerente_unidade', 'alcance_marketing', 'editar'),
  ('gerente_manutencao', 'zelo_equipamentos', 'editar'),
  ('gerente_manutencao', 'zelo_estrutura', 'editar'),
  ('gerente_manutencao', 'equipe', 'ver'),
  ('gerente_manutencao', 'insumo', 'editar'),
  ('gerente_manutencao', 'acordo', 'ver'),
  ('tecnico_manutencao', 'zelo_equipamentos', 'editar'),
  ('tecnico_manutencao', 'equipe', 'proprio'),
  ('tecnico_manutencao', 'insumo', 'editar'),
  ('tecnico_manutencao', 'acordo', 'proprio'),
  ('auxiliar_manutencao', 'zelo_estrutura', 'editar'),
  ('auxiliar_manutencao', 'equipe', 'proprio'),
  ('auxiliar_manutencao', 'insumo', 'editar'),
  ('auxiliar_manutencao', 'acordo', 'proprio'),
  ('analista_suporte_ti', 'zelo_equipamentos', 'ver'),
  ('analista_suporte_ti', 'zelo_estrutura', 'ver'),
  ('analista_suporte_ti', 'equipe', 'proprio'),
  ('analista_suporte_ti', 'insumo', 'editar'),
  ('analista_suporte_ti', 'acordo', 'proprio'),
  ('professor_musculacao', 'zelo_equipamentos', 'editar'),
  ('professor_musculacao', 'equipe', 'proprio'),
  ('professor_musculacao', 'acordo', 'proprio'),
  ('estagiario_musculacao', 'zelo_equipamentos', 'editar'),
  ('estagiario_musculacao', 'equipe', 'proprio'),
  ('estagiario_musculacao', 'acordo', 'proprio'),
  ('consultor_vendas', 'equipe', 'proprio'),
  ('consultor_vendas', 'acordo', 'proprio'),
  ('consultor_vendas', 'alcance_comercial', 'editar'),
  ('consultor_vendas', 'alcance_marketing', 'ver'),
  ('estagiario_recepcao', 'equipe', 'proprio'),
  ('estagiario_recepcao', 'acordo', 'proprio'),
  ('estagiario_recepcao', 'alcance_comercial', 'editar'),
  ('auxiliar_limpeza', 'equipe', 'proprio'),
  ('auxiliar_limpeza', 'acordo', 'proprio'),
  ('advogado', 'equipe', 'ver'),
  ('advogado', 'acordo', 'editar'),
  ('desenvolvedor', 'equipe', 'proprio'),
  ('desenvolvedor', 'acordo', 'proprio'),
  ('leitura', 'contas', 'ver'),
  ('leitura', 'zelo_equipamentos', 'ver'),
  ('leitura', 'zelo_estrutura', 'ver'),
  ('leitura', 'equipe', 'ver'),
  ('leitura', 'insumo', 'ver'),
  ('leitura', 'acordo', 'ver'),
  ('leitura', 'alcance_comercial', 'ver'),
  ('leitura', 'alcance_marketing', 'ver')
on conflict (cargo, frente) do update set nivel = excluded.nivel;

-- ── o coração: nível por cargo + onde atua ─────────────────────────────────
create or replace function public.m4_pode(
  _uid uuid, _frentes text[], _niveis text[], _cargos text[] default null, _unidade uuid default null
) returns boolean
language sql stable security definer set search_path = public as $$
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
         or a.cargo in ('diretor','diretor_financeiro')
         or ((c.escopo = 'empresa' or a.todas_unidades)
             and exists (select 1 from public.m4_unidades u where u.id = _unidade and u.empresa_id = a.empresa_id))
         or exists (select 1 from public.m4_atuacao_unidades x where x.atuacao_id = a.id and x.unidade_id = _unidade)
       )
  )
$$;
revoke all on function public.m4_pode(uuid, text[], text[], text[], uuid) from public, anon, authenticated;
grant execute on function public.m4_pode(uuid, text[], text[], text[], uuid) to service_role;

create or replace function public.m4_eh_admin(_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_admins where user_id = _uid)
$$;
revoke all on function public.m4_eh_admin(uuid) from public, anon, authenticated;
grant execute on function public.m4_eh_admin(uuid) to service_role;

-- ── M4 Contas ──────────────────────────────────────────────────────────────
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
      or case _role
           when 'admin'   then public.m4_eh_admin(_user_id)
           when 'diretor' then public.m4_pode(_user_id, array['contas'], array['editar'], array['diretor','diretor_financeiro'])
           when 'manager' then public.m4_pode(_user_id, array['contas'], array['editar'], array['diretor_operacoes','gerente_unidade','gerente_manutencao'])
           when 'viewer'  then public.m4_pode(_user_id, array['contas'], array['ver'])
           else false
         end
$$;

create or replace function public.has_finance_access(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (public.is_approved(_user_id) and exists (select 1 from public.user_roles where user_id = _user_id))
      or public.m4_pode(_user_id, array['contas'], array['ver','editar'])
$$;

create or replace function public.can_access_unit(_user_id uuid, _unit_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'admin'::public.app_role)
      or exists (select 1 from public.user_units where user_id = _user_id and unit_id = _unit_id)
      or exists (select 1 from public.m4_unidades u
                  where u.legal_unit_id = _unit_id
                    and public.m4_pode(_user_id, array['contas'], array['ver','editar'], null, u.id))
$$;

-- ── M4 Zelo ────────────────────────────────────────────────────────────────
create or replace function public.care_is_admin_or_gg(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.has_role(_uid, 'admin'::public.app_role)
    or exists (select 1 from public.care_user_roles where user_id = _uid and role = 'gerente_geral')
    or public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'], array['diretor','diretor_financeiro'])
    or exists (select 1 from public.m4_atuacoes a
                 join public.m4_cargo_niveis n on n.cargo = a.cargo and n.nivel = 'editar'
                                              and n.frente in ('zelo_equipamentos','zelo_estrutura')
                where a.user_id = _uid and a.todas_unidades
                  and a.cargo in ('diretor_operacoes','gerente_manutencao'))
  )
$$;

create or replace function public.care_can_access_unit(_uid uuid, _unit_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.care_is_admin_or_gg(_uid)
    or exists (select 1 from public.care_user_roles where user_id = _uid and unit_id = _unit_id)
    or exists (select 1 from public.m4_unidades u where u.care_unit_id = _unit_id
                and public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'], null, u.id))
  )
$$;

create or replace function public.care_can_manage_unit(_uid uuid, _unit_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.care_is_admin_or_gg(_uid)
    or exists (select 1 from public.care_user_roles
                where user_id = _uid and unit_id = _unit_id and role in ('gerente_unidade','lider'))
    or exists (select 1 from public.m4_unidades u where u.care_unit_id = _unit_id
                and public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'],
                                   array['diretor_operacoes','gerente_unidade','gerente_manutencao'], u.id))
  )
$$;

create or replace function public.care_is_gestao(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.has_role(_uid, 'admin'::public.app_role)
    or exists (select 1 from public.care_user_roles
                where user_id = _uid and role::text in ('gerente_geral','gerente_unidade','lider'))
    or public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'],
                      array['diretor','diretor_financeiro','diretor_operacoes','gerente_unidade','gerente_manutencao'])
  )
$$;

create or replace function public.care_is_membro(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.has_role(_uid, 'admin'::public.app_role)
    or exists (select 1 from public.care_user_roles where user_id = _uid)
    or public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'])
  )
$$;

create or replace function public.care_can_see_catalog(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.care_actor_ativo(_uid) and (
       public.care_is_admin_or_gg(_uid)
    or exists (select 1 from public.care_user_roles r where r.user_id = _uid)
    or public.m4_pode(_uid, array['zelo_equipamentos','zelo_estrutura'], array['editar'])
  )
$$;

create or replace function public.care_has_role(_uid uuid, _role care_role, _unit_id uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.care_user_roles
     where user_id = _uid and role = _role
       and (_unit_id is null or unit_id = _unit_id or unit_id is null)
  )
  or case _role
       when 'gerente_geral' then public.care_is_admin_or_gg(_uid)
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
$$;

-- ── M4 Acordo ──────────────────────────────────────────────────────────────
create or replace function public.legal_tem_papel(_uid uuid, _papeis legal_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.legal_user_roles r where r.user_id = _uid and r.role = any(_papeis))
      or ('admin' = any(_papeis) and public.m4_eh_admin(_uid))
      or ('diretor' = any(_papeis) and public.m4_pode(_uid, array['acordo'], array['editar'], array['diretor','diretor_financeiro']))
      or ('gerente_geral' = any(_papeis) and public.m4_pode(_uid, array['acordo'], array['editar'], array['diretor_operacoes']))
      or ('gerente' = any(_papeis) and public.m4_pode(_uid, array['acordo'], array['editar'], array['gerente_unidade','gerente_manutencao']))
      or ('advogado' = any(_papeis) and public.m4_pode(_uid, array['acordo'], array['editar'], array['advogado']))
      or ('socio_investidor' = any(_papeis) and public.m4_pode(_uid, array['acordo'], array['ver']))
$$;

create or replace function public.legal_pode(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or exists (select 1 from public.legal_user_roles r where r.user_id = _uid)
    or public.m4_pode(_uid, array['acordo'], array['ver','editar'])
  )
$$;

create or replace function public.legal_pode_unidade(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and (r.role = 'admin' or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['ver','editar'], null, u.id))
  )
$$;

create or replace function public.legal_pode_escrever(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and r.role <> 'socio_investidor'
             and (r.role = 'admin' or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], null, u.id))
  )
$$;

create or replace function public.legal_pode_conferir(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and r.role in ('admin','diretor','gerente_geral','advogado')
             and (r.role = 'admin' or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'],
                                   array['diretor','diretor_financeiro','diretor_operacoes','advogado'], u.id))
  )
$$;

create or replace function public.legal_ve_finance(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and r.role in ('admin','diretor')
             and (r.role = 'admin' or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], array['diretor','diretor_financeiro'], u.id))
  )
$$;
