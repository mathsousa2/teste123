-- Busca de endereço do estudo de ponto: correção global do ranking (05/12/2026).
-- 1) O NÚMERO digitado pesa: entre ruas de mesmo nome, vem antes a que tem esse número no cadastro (exato ou entre dois vizinhos,
--    interpolado). Antes, «av ipanema 5045» empatava com 16 «Ipanema» do estado e a de Sorocaba (a certa) ficava fora da lista.
-- 2) Município só no FIM do texto. Antes bastava conter o nome: «jardim novo horizonte» virava o município Novo Horizonte e a busca
--    zerava. Agora: texto todo = município, ou município depois de vírgula/hífen/barra → filtra (forte); município colado no fim sem
--    separador («... jardim x sorocaba») → só dá preferência (fraco). «- SP» e CEP no fim são ignorados.
-- 3) O resto do texto (bairro) desempata pela semelhança com o bairro do cadastro.

-- «nome, número, resto» → nome, número, município (forte/fraco) e o texto do bairro
create or replace function public.regiao_busca_partes(texto text)
returns table(nome text, num int, tipo text, mun text, mun_forte boolean, bairro text)
language sql stable set search_path = public, extensions as $f$
with t as (select lower(unaccent(texto)) t0),
p as (
  select coalesce(m[1], t0) nome0, m[2]::int num,
    -- resto sem separador inicial, sem «sp»/«são paulo - sp» de estado, sem CEP no fim
    nullif(trim(regexp_replace(regexp_replace(regexp_replace(coalesce(m[3], ''), '^[\s,\-/]+', ''),
      '[\s,\-/]*\d{5}-?\d{3}\s*$', ''), '[\s,\-/]+(sp|estado de sao paulo)\s*$', '')), '') resto
  from t, lateral (select regexp_match(t0, '^(.*?)[\s,]+(\d{1,6})\s*(.*)$') m) x),
mu as (
  select (select rm.nome from regiao_municipio rm
           where p.resto = rm.busca or p.resto like '%' || rm.busca
             and substr(p.resto, length(p.resto) - length(rm.busca), 1) ~ '[\s,\-/]'
           order by length(rm.busca) desc limit 1) mun
  from p),
f as (
  select p.*, mu.mun,
    (mu.mun is not null and (p.resto = (select busca from regiao_municipio where nome = mu.mun limit 1)
       or p.resto ~ ('[,\-/]\s*' || (select busca from regiao_municipio where nome = mu.mun limit 1) || '$'))) forte
  from p, mu)
select regiao_normaliza_logradouro(f.nome0), f.num, regiao_tipo_logradouro(f.nome0), f.mun, coalesce(f.forte, false),
  -- bairro = resto sem o município do fim (só quando o município é forte; fraco pode ser parte do bairro: «jardim novo horizonte»)
  nullif(trim(regexp_replace(case when not coalesce(f.forte, false) then coalesce(f.resto, '')
    else left(f.resto, length(f.resto) - length((select busca from regiao_municipio where nome = f.mun limit 1))) end, '[\s,\-/]+$', '')), '')
from f $f$;
revoke execute on function public.regiao_busca_partes(text) from public, anon, authenticated;
grant execute on function public.regiao_busca_partes(text) to service_role;

-- Grande SP (IPTU da capital + CNEFE endereço a endereço)
create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
language sql stable set search_path = public, extensions as $$
with n as (select * from regiao_busca_partes(texto)),
cand as (
  select e.logradouro, coalesce(e.municipio, 'São Paulo') mun, max(similarity(e.busca, n.nome)) s,
    (n.tipo is not null and regiao_tipo_logradouro(e.logradouro) = n.tipo) mesmo_tipo,
    (n.num is not null and n.num between min(e.numero) and max(e.numero)) cobre,
    (n.mun is not null and coalesce(e.municipio, 'São Paulo') = n.mun) mesmo_mun,
    coalesce(max(word_similarity(n.bairro, lower(unaccent(coalesce(e.bairro, e.distrito, ''))))), 0) s_bairro
  from regiao_endereco e, n
  where (e.busca % n.nome or e.busca like '%' || n.nome || '%') and (not n.mun_forte or coalesce(e.municipio, 'São Paulo') = n.mun)
  group by 1, 2, n.tipo, n.num, n.mun
  order by 3 desc, 5 desc, 6 desc, 7 desc, 4 desc, (min(e.municipio) is null) desc limit 24),
x as (
  select c.logradouro, c.mun, c.s, c.mesmo_tipo, c.cobre, c.mesmo_mun, c.s_bairro, n.num,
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
order by y.s desc, (y.exato is not null or not y.direto) desc, y.mesmo_mun desc, y.s_bairro desc, y.mesmo_tipo desc,
  (y.exato is not null) desc, (y.mun = 'São Paulo') desc
limit 8 $$;

-- Resto do estado (CNEFE compacto, uma linha por rua)
create or replace function public.regiao_buscar_rua(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
language sql stable set search_path = public, extensions as $$
with n as (select * from regiao_busca_partes(texto)),
cand as (
  select r.logradouro, r.municipio, r.numeros, r.lons, r.lats, r.cep, r.localidade, similarity(r.busca, n.nome) s,
    (n.tipo is not null and regiao_tipo_logradouro(r.logradouro) = n.tipo) mesmo_tipo,
    (n.num is not null and n.num between (select min(k) from unnest(r.numeros) k) and (select max(k) from unnest(r.numeros) k)) cobre,
    (n.mun is not null and r.municipio = n.mun) mesmo_mun,
    coalesce(word_similarity(n.bairro, lower(unaccent(coalesce(r.localidade, '')))), 0) s_bairro
  from regiao_rua r, n
  where (r.busca % n.nome or r.busca like '%' || n.nome || '%') and (not n.mun_forte or r.municipio = n.mun)
  order by 8 desc, 10 desc, 11 desc, 12 desc, 9 desc limit 8),
x as (
  select c.*, n.num,
    (select array[k, lo, la]::float8[] from unnest(c.numeros, c.lons, c.lats) u(k, lo, la) where k = n.num limit 1) exato,
    (select array[k, lo, la]::float8[] from unnest(c.numeros, c.lons, c.lats) u(k, lo, la)
       where n.num is not null and k < n.num and k % 2 = n.num % 2 order by k desc limit 1) antes,
    (select array[k, lo, la]::float8[] from unnest(c.numeros, c.lons, c.lats) u(k, lo, la)
       where n.num is not null and k > n.num and k % 2 = n.num % 2 order by k limit 1) depois,
    (select array[k, lo, la]::float8[] from unnest(c.numeros, c.lons, c.lats) u(k, lo, la) order by abs(k - coalesce(n.num, 0)) limit 1) perto
  from cand c, n),
y as (select x.*, (x.exato is not null or x.antes is null or x.depois is null) direto,
        (x.num - x.antes[1]) / nullif(x.depois[1] - x.antes[1], 0) f from x)
select y.logradouro,
  case when y.direto then y.perto[1]::int else y.num end,
  case when y.direto then y.perto[3] else y.antes[3] + (y.depois[3] - y.antes[3]) * y.f end,
  case when y.direto then y.perto[2] else y.antes[2] + (y.depois[2] - y.antes[2]) * y.f end,
  y.s, initcap(lower(y.localidade)), null::text, nullif(y.cep, ''), not y.direto, y.municipio
from y
order by y.s desc, (y.exato is not null or not y.direto) desc, y.mesmo_mun desc, y.s_bairro desc, y.mesmo_tipo desc, (y.exato is not null) desc
limit 8 $$;
