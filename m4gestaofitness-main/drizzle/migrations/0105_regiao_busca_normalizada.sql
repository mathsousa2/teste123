-- 0105 · Estudo de ponto: busca de endereço compara nomes NORMALIZADOS dos dois lados (abreviações do cadastro por extenso,
-- sem o tipo). Erro achado em 26/11: «rua nossa senhora das merces 847» trazia «R ROSA DE NOSSA SENHORA» primeiro.
-- Inclui UPDATE de dado (coluna busca de regiao_endereco, 1,5 mi linhas). CREATE OR REPLACE zera o SET: timeout reaplicado.
set search_path = public, extensions;
-- Normaliza nome de logradouro para busca: minúsculas, sem acento, abreviações do cadastro por extenso
-- (NSRA → nossa senhora, DEP → deputado…) e SEM o tipo (rua/avenida…), igual dos dois lados (cadastro e o que se digita).
create or replace function public.regiao_normaliza_logradouro(t text) returns text
language sql immutable set search_path = public, extensions as $$
  select trim(regexp_replace(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      ' ' || regexp_replace(lower(unaccent(coalesce(t, ''))), '[,.\-]', ' ', 'g') || ' ',
      ' nsra ', ' nossa senhora ', 'g'), ' n s ', ' nossa senhora ', 'g'), ' dep ', ' deputado ', 'g'), ' dr ', ' doutor ', 'g'),
      ' prof ', ' professor ', 'g'), ' gal ', ' general ', 'g'), ' cel ', ' coronel ', 'g'), ' eng ', ' engenheiro ', 'g'),
      ' pde ', ' padre ', 'g'), ' sta ', ' santa ', 'g'), ' sto ', ' santo ', 'g'), ' pres ', ' presidente ', 'g'),
      ' mal ', ' marechal ', 'g'), ' gov ', ' governador ', 'g'), ' brig ', ' brigadeiro ', 'g'), ' sen ', ' senador ', 'g'),
    '^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|pca|estrada|estr|est|largo|lgo|viela|vl|rodovia|rod|passagem|pass|viaduto|vd)\s+', '')) $$;

update public.regiao_endereco set busca = public.regiao_normaliza_logradouro(logradouro);

create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean)
language sql stable set search_path = public, extensions as $$
with t as (
  select lower(unaccent(texto)) t0, (regexp_match(texto, '(\d{1,6})\s*$'))[1]::int num),
n as (
  select regiao_normaliza_logradouro(regexp_replace(t0, '\d{1,6}\s*$', '')) nome, num from t),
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

revoke execute on function public.regiao_normaliza_logradouro(text) from public, anon, authenticated;
grant execute on function public.regiao_normaliza_logradouro(text) to service_role;
revoke execute on function public.regiao_buscar_endereco(text) from public, anon, authenticated;
grant execute on function public.regiao_buscar_endereco(text) to service_role;
alter function public.regiao_buscar_endereco(text) set statement_timeout = '15s';
