-- 0100 · Estudo de ponto: busca interpola número que não existe no cadastro (ex.: Cantídio Sampaio 5001)
-- e as funções do estudo ganham 30 s de limite (cache frio no Micro passava dos 8 s do authenticator).
set search_path = public, extensions;
create index if not exists regiao_endereco_logradouro_numero on public.regiao_endereco (logradouro, numero);
-- RETURNS TABLE muda (aproximado) → DROP + CREATE; a ACL é recriada embaixo (banco.md §4.3).
drop function if exists public.regiao_buscar_endereco(text);
create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean)
language sql stable set search_path = public, extensions as $$
with t as (
  select lower(unaccent(texto)) t0, (regexp_match(texto, '(\d{1,6})\s*$'))[1]::int num),
n as (
  select trim(regexp_replace(regexp_replace(regexp_replace(t0, '\d{1,6}\s*$', ''), '[,.-]', ' ', 'g'),
    '^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|estrada|estr|largo|lgo|viela|vl|rodovia|rod|passagem|pass)\s+', '')) nome, num from t),
cand as (
  select e.logradouro, max(similarity(e.busca, n.nome)) s
  from regiao_endereco e, n where e.busca % n.nome or e.busca like '%' || n.nome || '%'
  group by e.logradouro order by 2 desc limit 6),
x as (
  select c.logradouro, c.s, n.num,
    (select row(e.numero, e.geom, e.bairro, e.distrito, e.cep)::text from regiao_endereco e where e.logradouro = c.logradouro and e.numero = n.num) exato,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and n.num is not null and e.numero < n.num and e.numero % 2 = n.num % 2 order by e.numero desc limit 1) antes,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and n.num is not null and e.numero > n.num and e.numero % 2 = n.num % 2 order by e.numero limit 1) depois,
    (select e from regiao_endereco e where e.logradouro = c.logradouro order by abs(e.numero - coalesce(n.num, 0)) limit 1) perto
  from cand c, n)
select x.logradouro,
  case when x.exato is not null or x.antes is null or x.depois is null then (x.perto).numero else x.num end,
  st_y(g), st_x(g), x.s,
  case when x.exato is not null or x.antes is null or x.depois is null then (x.perto).bairro else coalesce((x.antes).bairro, (x.depois).bairro, (x.perto).bairro) end,
  case when x.exato is not null or x.antes is null or x.depois is null then (x.perto).distrito else coalesce((x.antes).distrito, (x.depois).distrito, (x.perto).distrito) end,
  case when x.exato is not null or x.antes is null or x.depois is null then (x.perto).cep else coalesce((x.antes).cep, (x.depois).cep, (x.perto).cep) end,
  not (x.exato is not null or x.antes is null or x.depois is null)
from x, lateral (select case
    when x.exato is not null or x.antes is null or x.depois is null then (x.perto).geom
    else st_lineinterpolatepoint(st_makeline((x.antes).geom, (x.depois).geom),
           (x.num - (x.antes).numero)::float8 / nullif((x.depois).numero - (x.antes).numero, 0))
  end g) p
order by x.s desc $$;
revoke execute on function public.regiao_buscar_endereco(text) from public, anon, authenticated;
grant execute on function public.regiao_buscar_endereco(text) to service_role;
-- Limite próprio só destas funções (o resto do M4 continua com os 8 s do papel authenticator).
alter function public.regiao_estudo(float8, float8, text, int) set statement_timeout = '30s';
alter function public.regiao_buscar_endereco(text) set statement_timeout = '15s';
