-- ---------------------------------------------------------------------------
-- 1. Os papéis do módulo Legal.
-- ---------------------------------------------------------------------------
create type public.legal_role as enum (
  'admin',
  'diretor',
  'gerente_geral',
  'gerente',
  'advogado',
  'socio_investidor'
);

-- ---------------------------------------------------------------------------
-- 2. Os crachás.
-- ---------------------------------------------------------------------------
create table public.legal_user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       public.legal_role not null,
  unit_id    text references public.units(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint legal_user_roles_unit_ck check (
    (role =  'gerente' and unit_id is not null) or
    (role <> 'gerente' and unit_id is null)
  )
);

create unique index legal_user_roles_uq
  on public.legal_user_roles (user_id, role, coalesce(unit_id, '*'));

alter table public.legal_user_roles enable row level security;

-- ---------------------------------------------------------------------------
-- 3. A porta dos fundos, com nome próprio.
-- ---------------------------------------------------------------------------
create or replace function public.legal_admin_global(_uid uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.has_role(_uid, 'admin'::public.app_role)
$$;

-- ---------------------------------------------------------------------------
-- 4. Quem está ativo.
-- ---------------------------------------------------------------------------
create or replace function public.legal_actor_ativo(_uid uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.profiles p
     where p.id = _uid and p.status = 'approved' and p.archived_at is null
  )
$$;

-- ---------------------------------------------------------------------------
-- 5. Tem algum destes papéis?
-- ---------------------------------------------------------------------------
create or replace function public.legal_tem_papel(_uid uuid, _papeis public.legal_role[])
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.legal_user_roles r
     where r.user_id = _uid and r.role = any(_papeis)
  )
$$;

-- ---------------------------------------------------------------------------
-- 6. Tem QUALQUER acesso ao Legal?
-- ---------------------------------------------------------------------------
create or replace function public.legal_pode(_uid uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or exists (select 1 from public.legal_user_roles r where r.user_id = _uid)
  )
$$;

-- ---------------------------------------------------------------------------
-- 7. Direção.
-- ---------------------------------------------------------------------------
create or replace function public.legal_direcao(_uid uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid, array['admin','diretor']::public.legal_role[])
  )
$$;

-- ---------------------------------------------------------------------------
-- 8. Pode ESCREVER nesta unidade.
-- ---------------------------------------------------------------------------
create or replace function public.legal_pode_escrever(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid,
         array['admin','diretor','gerente_geral','advogado']::public.legal_role[])
    or exists (select 1 from public.legal_user_roles r
                where r.user_id = _uid and r.role = 'gerente' and r.unit_id = _unit)
  )
$$;

-- ---------------------------------------------------------------------------
-- 9. Pode VER esta unidade.
-- ---------------------------------------------------------------------------
create or replace function public.legal_pode_unidade(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.legal_pode_escrever(_uid, _unit)
      or (_unit is not null
          and public.legal_actor_ativo(_uid)
          and public.legal_tem_papel(_uid, array['socio_investidor']::public.legal_role[])
          and exists (select 1 from public.user_units u
                       where u.user_id = _uid and u.unit_id = _unit))
$$;

-- ---------------------------------------------------------------------------
-- 10. De qual unidade é este contrato / este documento.
-- ---------------------------------------------------------------------------
create or replace function public.legal_unidade_do_contrato(_contrato uuid)
returns text language sql stable security definer set search_path to 'public' as $$
  select c.unit_id from public.legal_contratos c where c.id = _contrato
$$;

create or replace function public.legal_unidade_do_documento(_documento uuid)
returns text language sql stable security definer set search_path to 'public' as $$
  select c.unit_id
    from public.legal_documentos d
    join public.legal_contratos c on c.id = d.contrato_id
   where d.id = _documento
$$;

-- ---------------------------------------------------------------------------
-- 11. As policies da própria tabela de crachás.
-- ---------------------------------------------------------------------------
create policy legal_user_roles_ler_o_proprio
  on public.legal_user_roles for select to authenticated
  using (user_id = auth.uid());

create policy legal_user_roles_direcao
  on public.legal_user_roles for all to authenticated
  using      (public.legal_direcao(auth.uid()))
  with check (public.legal_direcao(auth.uid()));

-- ---------------------------------------------------------------------------
-- 12. As duas chaves estrangeiras que faltam.
-- ---------------------------------------------------------------------------
alter table public.legal_contratos
  add constraint legal_contratos_unit_fk
  foreign key (unit_id) references public.units(id);

alter table public.legal_correcoes
  add constraint legal_correcoes_unit_fk
  foreign key (unit_id) references public.units(id);
