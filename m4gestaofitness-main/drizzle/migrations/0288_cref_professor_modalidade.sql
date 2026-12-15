-- 0288 · Professor de modalidade NÃO exige CREF (Gustavo, 14/12: «professor de modalidade nao precisa de CREF»).
-- Corrige a sugestão 4 do PDF da D-68: «exige CREF» nasce marcado só em Professor de musculação e Estagiário de
-- musculação. Atualiza as fichas que a 0287 criou e a semeadura dos clientes novos. Só muda a marcação; nada apagado.
update public.m4_cargos_trabalho set exige_cref = false where acesso = 'professor_modalidade' and exige_cref;

create or replace function public.m4_semear_cargos_trabalho(_empresa text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.m4_cargos_trabalho (empresa_id, nome, acesso, forma_pagamento, exige_cref, ativo)
  select e.id, c.nome, c.key, 'mensal',
         c.key in ('professor_musculacao', 'estagiario_musculacao'),
         not (e.id <> 'm4' and c.key in ('advogado', 'contador', 'desenvolvedor', 'leitura'))
  from public.m4_empresas e cross join public.m4_cargos c
  where (_empresa is null or e.id = _empresa)
  on conflict (empresa_id, acesso) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.m4_semear_cargos_trabalho(text) from public, anon, authenticated;
grant execute on function public.m4_semear_cargos_trabalho(text) to service_role;
