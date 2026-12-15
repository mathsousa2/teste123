create or replace function public.care_unidades_publicas()
returns table(id uuid, name text, code text)
language sql stable security definer set search_path to 'public'
as $$ select u.id, u.name, u.code from public.care_units u order by u.name $$;

revoke execute on function public.care_unidades_publicas() from public;
grant execute on function public.care_unidades_publicas() to anon, authenticated;

drop policy if exists "Anyone can list units (public)" on public.care_units;