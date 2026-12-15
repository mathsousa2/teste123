alter table public.legal_invites
  add column unit_ids text[] not null default '{}';

update public.legal_invites
   set unit_ids = case
     when unit_id is not null then array[unit_id]
     when role = 'admin'      then '{}'::text[]
     else coalesce((select array_agg(u.id order by u.id) from public.units u), '{}'::text[])
   end;

alter table public.legal_invites drop constraint legal_invites_unit_ck;

alter table public.legal_invites
  add constraint legal_invites_unidades_ck check (
    (role =  'admin' and cardinality(unit_ids) = 0) or
    (role <> 'admin' and cardinality(unit_ids) >= 1)
  );

alter table public.legal_user_roles drop constraint legal_user_roles_unit_ck;

alter table public.legal_user_roles
  add constraint legal_user_roles_unit_ck check (
    (role =  'admin' and unit_id is null) or
    (role <> 'admin' and unit_id is not null)
  );

create or replace function public.legal_convite_aceitar()
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _uid uuid; _email text; c record;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado para aceitar o convite'; end if;

  select lower(btrim(u.email)) into _email from auth.users u where u.id = _uid;
  if _email is null or _email = '' then raise exception 'usuario sem e-mail'; end if;

  select i.id, i.role, i.unit_ids into c
    from public.legal_invites i
   where i.email = _email and i.status = 'pendente'
   order by i.criado_em desc
   limit 1;
  if not found then raise exception 'nao ha convite pendente do M4 Legal para este e-mail'; end if;

  if c.role = 'admin' then
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    values (_uid, c.role, null, _uid)
    on conflict do nothing;
  else
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    select _uid, c.role, x, _uid from unnest(c.unit_ids) as x
    on conflict do nothing;
  end if;

  update public.legal_invites
     set status = 'aceito', aceito_em = now(), aceito_por = _uid
   where id = c.id;

  return c.id;
end $$;

create or replace function public.legal_pode_unidade(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and (r.role = 'admin' or r.unit_id = _unit)))
  )
$$;

create or replace function public.legal_pode_escrever(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and r.role <> 'socio_investidor'
             and (r.role = 'admin' or r.unit_id = _unit)))
  )
$$;

create or replace function public.legal_minhas_unidades()
returns table (unit_id text, unit_name text)
language sql stable security definer set search_path to 'public' as $$
  select u.id, u.name
    from public.units u
   where public.legal_pode_unidade(auth.uid(), u.id)
   order by u.name
$$;

grant execute on function public.legal_minhas_unidades() to authenticated;
