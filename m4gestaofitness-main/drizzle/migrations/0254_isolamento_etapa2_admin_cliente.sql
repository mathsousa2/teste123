-- 0254 · Isolamento etapa 2, parte 2a: o NÚCLEO do «admin do cliente» e do «suporte da M4 com autorização».
-- Decisões do Gustavo (13/12/2026): D-32 admin do cliente = cargo Diretor naquele cliente; D-33 autorização do
-- suporte vale 7 dias por padrão, revogável; D-34 o admin da M4 sem atuar no cliente e sem autorização não vê o
-- cliente — mesma marca (ex.: outro franqueado Gaviões) NÃO dá acesso: marca é cadastro comum, academia é do cliente.
-- Esta parte troca só as 3 funções «mesmo cliente» (usadas por 18 regras). As 103 regras «só admin da M4» e as
-- funções do servidor mudam nas próximas partes, módulo a módulo. Só acrescenta/troca função; nada é apagado.

create table if not exists public.m4_suporte_autorizacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.m4_empresas(id),
  usuario_id uuid not null references auth.users(id),          -- quem da M4 pode entrar
  motivo text not null check (length(trim(motivo)) >= 3),
  desde timestamptz not null default now(),
  ate timestamptz not null default (now() + interval '7 days'),
  autorizado_por uuid not null default auth.uid() references auth.users(id),
  revogado_em timestamptz,
  revogado_por uuid references auth.users(id),
  check (ate > desde)
);
create index if not exists m4_suporte_autorizacoes_ativas on public.m4_suporte_autorizacoes (empresa_id, usuario_id, ate) where revogado_em is null;
alter table public.m4_suporte_autorizacoes enable row level security;
revoke all on public.m4_suporte_autorizacoes from public, anon, authenticated;
grant select, insert, update on public.m4_suporte_autorizacoes to authenticated;
grant all on public.m4_suporte_autorizacoes to service_role;

-- A M4 é a plataforma: os dados DELA o admin da M4 sempre vê.
create or replace function public.m4_e_plataforma(_empresa text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_empresas e where e.id = _empresa and e.tipo = 'plataforma')
$$;

-- O admin da M4 pode entrar NESTE cliente? (plataforma; ou atua nele; ou autorização ativa)
create or replace function public.m4_suporte_liberado(_uid uuid, _empresa text)
returns boolean language sql stable security definer set search_path = public as $$
  select _empresa is not null and public.has_role(_uid, 'admin'::public.app_role) and (
       public.m4_e_plataforma(_empresa)
    or exists (select 1 from public.m4_atuacoes a
                 join public.profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
                where a.user_id = _uid and a.empresa_id = _empresa)
    or exists (select 1 from public.m4_suporte_autorizacoes s
                where s.usuario_id = _uid and s.empresa_id = _empresa and s.revogado_em is null and now() between s.desde and s.ate)
  )
$$;

-- Admin do cliente (D-32): Diretor naquele cliente, ou o suporte da M4 liberado.
create or replace function public.m4_admin_cliente(_uid uuid, _empresa text)
returns boolean language sql stable security definer set search_path = public as $$
  select _empresa is not null and (
       public.m4_suporte_liberado(_uid, _empresa)
    or exists (select 1 from public.m4_atuacoes a
                 join public.profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
                where a.user_id = _uid and a.empresa_id = _empresa and a.cargo = 'diretor')
  )
$$;

-- As 3 funções «mesmo cliente»: o admin da M4 deixa de passar sempre; passa só onde está liberado (D-34).
create or replace function public.m4_mesmo_cliente(_uid uuid, _empresa text)
returns boolean language sql stable security definer set search_path = public as $$
  select _empresa is not null and (
       public.m4_suporte_liberado(_uid, _empresa)
    or exists (select 1
                 from public.m4_atuacoes a
                 join public.profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
                where a.user_id = _uid and a.empresa_id = _empresa)
  )
$$;
create or replace function public.m4_mesmo_cliente_legal(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_unidades u
                  where u.legal_unit_id = _unit and public.m4_mesmo_cliente(_uid, u.empresa_id))
$$;
create or replace function public.m4_mesmo_cliente_care(_uid uuid, _care_unit uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_unidades u
                  where u.care_unit_id = _care_unit and public.m4_mesmo_cliente(_uid, u.empresa_id))
$$;

-- Regras da tabela de autorizações: o admin do cliente vê, concede e revoga as do PRÓPRIO cliente;
-- quem foi autorizado vê as suas. Ninguém apaga (é o registro).
drop policy if exists m4_suporte_aut_ler on public.m4_suporte_autorizacoes;
create policy m4_suporte_aut_ler on public.m4_suporte_autorizacoes for select to authenticated
  using (usuario_id = auth.uid() or public.m4_admin_cliente(auth.uid(), empresa_id));
drop policy if exists m4_suporte_aut_conceder on public.m4_suporte_autorizacoes;
create policy m4_suporte_aut_conceder on public.m4_suporte_autorizacoes for insert to authenticated
  with check (autorizado_por = auth.uid() and public.m4_admin_cliente(auth.uid(), empresa_id)
              and exists (select 1 from public.m4_atuacoes a where a.user_id = auth.uid() and a.empresa_id = m4_suporte_autorizacoes.empresa_id and a.cargo = 'diretor'));
drop policy if exists m4_suporte_aut_revogar on public.m4_suporte_autorizacoes;
create policy m4_suporte_aut_revogar on public.m4_suporte_autorizacoes for update to authenticated
  using (exists (select 1 from public.m4_atuacoes a where a.user_id = auth.uid() and a.empresa_id = m4_suporte_autorizacoes.empresa_id and a.cargo = 'diretor'))
  with check (revogado_em is not null and revogado_por = auth.uid());

-- As funções seguem alcançáveis pelas regras (são chamadas DENTRO delas), como as «mesmo cliente» de antes.
revoke execute on function public.m4_e_plataforma(text) from public, anon;
revoke execute on function public.m4_suporte_liberado(uuid, text) from public, anon;
revoke execute on function public.m4_admin_cliente(uuid, text) from public, anon;
grant execute on function public.m4_e_plataforma(text), public.m4_suporte_liberado(uuid, text), public.m4_admin_cliente(uuid, text) to authenticated, service_role;
