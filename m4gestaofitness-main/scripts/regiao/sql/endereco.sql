-- Busca de endereço na capital (lotes do IPTU/GeoSampa) e na Grande SP (CNEFE/IBGE), sem serviço externo.
-- "rua ibitirama 1951" → R IBITIRAMA 1951; "av jurua 253 barueri" → AVENIDA JURUA 253, Barueri (município depois do número filtra).
-- A chave é logradouro + MUNICÍPIO (a mesma rua existe em várias cidades). Número que não existe no cadastro é INTERPOLADO entre
-- os vizinhos da mesma calçada (mesma paridade) — só com vizinho dos DOIS lados; senão vem o número existente mais perto.
-- Nome comparado normalizado dos dois lados (regiao_normaliza_logradouro). municipio nulo na tabela = capital.
-- tipo do logradouro reduzido a uma sigla (rua → r, avenida/av → av …) para desempatar «avenida juruá» de «rua juruá»
create or replace function public.regiao_tipo_logradouro(t text) returns text
language sql immutable set search_path = public, extensions as $f$
  select case (regexp_match(lower(unaccent(coalesce(t, ''))), '^\s*([a-z]+)'))[1]
    when 'r' then 'r' when 'rua' then 'r' when 'av' then 'av' when 'avenida' then 'av' when 'al' then 'al' when 'alameda' then 'al'
    when 'tv' then 'tv' when 'travessa' then 'tv' when 'pc' then 'pc' when 'pca' then 'pc' when 'praca' then 'pc'
    when 'estr' then 'estr' when 'est' then 'estr' when 'estrada' then 'estr' when 'rod' then 'rod' when 'rodovia' then 'rod'
    when 'lgo' then 'lgo' when 'largo' then 'lgo' when 'vl' then 'vl' when 'viela' then 'vl' end $f$;

create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
language sql stable set search_path = public, extensions as $$
with t as (select lower(unaccent(texto)) t0),
p as (  -- «nome, número [- município]»; sem número, o texto todo é o nome
  select coalesce(m[1], t0) nome0, m[2]::int num, nullif(trim(regexp_replace(coalesce(m[3], ''), '^[\s,\-]+', '')), '') resto
  from t, lateral (select regexp_match(t0, '^(.*?)[\s,]+(\d{1,6})\s*(.*)$') m) x),
mu as (select (select rm.nome from regiao_municipio rm where p.resto is not null and (p.resto = rm.busca or p.resto like '%' || rm.busca || '%')
               order by length(rm.busca) desc limit 1) mun from p),
n as (select regiao_normaliza_logradouro(p.nome0) nome, p.num, mu.mun, regiao_tipo_logradouro(p.nome0) tipo from p, mu),
cand as (
  -- desempate: mesmo tipo digitado (avenida × rua), depois a capital
  select e.logradouro, coalesce(e.municipio, 'São Paulo') mun, max(similarity(e.busca, n.nome)) s,
    (n.tipo is not null and regiao_tipo_logradouro(e.logradouro) = n.tipo) mesmo_tipo
  from regiao_endereco e, n
  where (e.busca % n.nome or e.busca like '%' || n.nome || '%') and (n.mun is null or coalesce(e.municipio, 'São Paulo') = n.mun)
  group by 1, 2, n.tipo order by 3 desc, 4 desc, (min(e.municipio) is null) desc limit 24),
x as (
  select c.logradouro, c.mun, c.s, c.mesmo_tipo, n.num,
    (select e.numero from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and e.numero = n.num limit 1) exato,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and n.num is not null and e.numero < n.num and e.numero % 2 = n.num % 2 order by e.numero desc limit 1) antes,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and n.num is not null and e.numero > n.num and e.numero % 2 = n.num % 2 order by e.numero limit 1) depois,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun order by abs(e.numero - coalesce(n.num, 0)) limit 1) perto
  from cand c, n),
y as (select x.*, (x.exato is not null or x.antes is null or x.depois is null) direto from x)
select y.logradouro,
  case when y.direto then (y.perto).numero else y.num end,
  st_y(g), st_x(g), y.s,
  case when y.direto then (y.perto).bairro else coalesce((y.antes).bairro, (y.depois).bairro, (y.perto).bairro) end,
  case when y.direto then (y.perto).distrito else coalesce((y.antes).distrito, (y.depois).distrito, (y.perto).distrito) end,
  case when y.direto then (y.perto).cep else coalesce((y.antes).cep, (y.depois).cep, (y.perto).cep) end,
  not y.direto,
  y.mun
from y, lateral (select case
    when y.direto then (y.perto).geom
    else st_lineinterpolatepoint(st_makeline((y.antes).geom, (y.depois).geom),
           (y.num - (y.antes).numero)::float8 / nullif((y.depois).numero - (y.antes).numero, 0))
  end g) q
order by y.s desc, y.mesmo_tipo desc, (y.exato is not null) desc, (y.mun = 'São Paulo') desc
limit 8 $$;
