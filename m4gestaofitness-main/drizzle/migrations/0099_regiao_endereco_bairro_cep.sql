-- 0099 · Estudo de ponto: a busca de endereço passa a dizer de onde é a rua (bairro, distrito, CEP).
-- Pedido do Gustavo (26/11/2026): «faltou a descrição embaixo pra eu saber de onde é a rua».
-- Os dados de regiao_endereco são recarregados à parte (scripts/regiao/carregar.sh regiao_endereco).
set search_path = public, extensions;
alter table public.regiao_endereco add column if not exists cep text, add column if not exists bairro text, add column if not exists distrito text;
-- RETURNS TABLE muda → DROP + CREATE, e o DROP apaga a ACL: recriada embaixo (banco.md §4.3).
drop function if exists public.regiao_buscar_endereco(text);
create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text)
language sql stable set search_path = public, extensions as $$
with t as (
  select lower(unaccent(texto)) t0, (regexp_match(texto, '(\d{1,6})\s*$'))[1]::int num),
n as (
  select trim(regexp_replace(regexp_replace(regexp_replace(t0, '\d{1,6}\s*$', ''), '[,.-]', ' ', 'g'),
    '^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|estrada|estr|largo|lgo|viela|vl|rodovia|rod|passagem|pass)\s+', '')) nome, num from t),
cand as (
  select e.logradouro, max(similarity(e.busca, n.nome)) s
  from regiao_endereco e, n where e.busca % n.nome or e.busca like '%' || n.nome || '%'
  group by e.logradouro order by 2 desc limit 6)
select c.logradouro, x.numero, st_y(x.geom), st_x(x.geom), c.s, x.bairro, x.distrito, x.cep
from cand c, n, lateral (select e.numero, e.geom, e.bairro, e.distrito, e.cep from regiao_endereco e where e.logradouro = c.logradouro
  order by abs(e.numero - coalesce(n.num, 0)) limit 1) x
order by c.s desc $$;
revoke execute on function public.regiao_buscar_endereco(text) from public, anon, authenticated;
grant execute on function public.regiao_buscar_endereco(text) to service_role;
