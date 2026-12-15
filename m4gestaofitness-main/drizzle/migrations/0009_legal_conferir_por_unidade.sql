create or replace function public.legal_pode_conferir(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and r.role in ('admin','diretor','gerente_geral','advogado')
             and (r.role = 'admin' or r.unit_id = _unit)))
  )
$$;