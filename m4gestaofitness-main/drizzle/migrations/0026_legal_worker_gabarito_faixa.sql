drop function if exists public.legal_worker_gabarito(text);

create function public.legal_worker_gabarito(_perfil text)
returns table(campo text, ordem integer, rotulo text, tipo text,
              obrigatorio boolean, o_que_procurar text,
              min_num numeric, max_num numeric)
language sql
stable
security definer
set search_path to 'public'
as $$
  select g.campo, g.ordem, g.rotulo, g.tipo, g.obrigatorio, g.o_que_procurar,
         g.min_num, g.max_num
    from public.legal_gabaritos g
   where g.perfil = _perfil and g.ativo
   order by g.ordem;
$$;

revoke execute on function public.legal_worker_gabarito(text) from public, anon, authenticated;
grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;