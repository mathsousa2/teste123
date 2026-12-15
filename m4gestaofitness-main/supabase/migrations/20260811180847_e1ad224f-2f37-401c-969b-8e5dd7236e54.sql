create or replace function public.eu_tenho_senha()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select u.encrypted_password is not null and u.encrypted_password <> ''
       from auth.users u where u.id = auth.uid()),
    false)
$$;
revoke all on function public.eu_tenho_senha() from public;
grant execute on function public.eu_tenho_senha() to authenticated;