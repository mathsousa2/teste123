create or replace function public.admin_quem_tem_senha()
returns table (user_id uuid, tem_senha boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'forbidden';
  end if;
  return query
    select u.id, (u.encrypted_password is not null and u.encrypted_password <> '')
    from auth.users u;
end;
$$;

revoke all on function public.admin_quem_tem_senha() from public;
grant execute on function public.admin_quem_tem_senha() to authenticated;