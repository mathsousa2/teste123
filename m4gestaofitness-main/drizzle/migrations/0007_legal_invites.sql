create table public.legal_invites (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  display_name  text,
  role          public.legal_role not null,
  unit_id       text references public.units(id) on delete cascade,

  status        text not null default 'pendente',
  convidado_por uuid not null references auth.users(id),
  criado_em     timestamptz not null default now(),

  aceito_por    uuid references auth.users(id) on delete set null,
  aceito_em     timestamptz,
  cancelado_por uuid references auth.users(id) on delete set null,
  cancelado_em  timestamptz,
  motivo        text,

  constraint legal_invites_email_ck
    check (email = lower(btrim(email)) and position('@' in email) > 1),

  constraint legal_invites_status_ck
    check (status in ('pendente','aceito','cancelado')),

  constraint legal_invites_unit_ck check (
    (role =  'gerente' and unit_id is not null) or
    (role <> 'gerente' and unit_id is null)
  ),

  constraint legal_invites_carimbo_ck check (
    (status = 'pendente'  and aceito_em is null and cancelado_em is null)
 or (status = 'aceito'    and aceito_em is not null and aceito_por is not null and cancelado_em is null)
 or (status = 'cancelado' and cancelado_em is not null and cancelado_por is not null and aceito_em is null)
  )
);

create unique index legal_invites_um_pendente
  on public.legal_invites (email)
  where status = 'pendente';

create index legal_invites_pendentes on public.legal_invites (status, criado_em desc);

alter table public.legal_invites enable row level security;

create policy legal_invites_ler on public.legal_invites
  for select to authenticated
  using (public.legal_direcao(auth.uid()));

create policy legal_invites_convidar on public.legal_invites
  for insert to authenticated
  with check (
        public.legal_direcao(auth.uid())
    and convidado_por = auth.uid()
    and status = 'pendente'
  );

create or replace function public.legal_convite_cancelar(_id uuid, _motivo text default null)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare _n integer;
begin
  if not public.legal_direcao(auth.uid()) then
    raise exception 'sem permissao para cancelar convite do M4 Legal';
  end if;

  update public.legal_invites
     set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid(),
         motivo = nullif(btrim(coalesce(_motivo, '')), '')
   where id = _id and status = 'pendente';

  get diagnostics _n = row_count;
  return _n > 0;
end $$;

create or replace function public.legal_convite_aceitar()
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _uid uuid; _email text; c record;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado para aceitar o convite'; end if;

  select lower(btrim(u.email)) into _email from auth.users u where u.id = _uid;
  if _email is null or _email = '' then raise exception 'usuario sem e-mail'; end if;

  select i.id, i.role, i.unit_id into c
    from public.legal_invites i
   where i.email = _email and i.status = 'pendente'
   order by i.criado_em desc
   limit 1;
  if not found then raise exception 'nao ha convite pendente do M4 Legal para este e-mail'; end if;

  insert into public.legal_user_roles (user_id, role, unit_id, created_by)
  values (_uid, c.role, c.unit_id, _uid)
  on conflict do nothing;

  update public.legal_invites
     set status = 'aceito', aceito_em = now(), aceito_por = _uid
   where id = c.id;

  return c.id;
end $$;