-- Busca de endereço do estudo de ponto: tempo estourado (07/12/2026).
-- «Rua dos marapes 157» dava «canceling statement due to statement timeout»: regiao_buscar_endereco levava ~12 s (limite 8 s).
-- Causa: a semelhança do nome (pg_trgm) rodava nos 3,6 mi de linhas de regiao_endereco; trigramas comuns («mar», «ara», «pes»)
-- devolviam 264 mil candidatos e o recheck lia ~300 MB do disco (a Micro, 1 GB, não segura a tabela na memória).
-- Correção: regiao_endereco_rua, uma linha por (busca, logradouro, município) — 99.485 linhas — com min/máx do número e os
-- bairros; a busca por semelhança roda nela e só o número exato/interpolação volta à tabela grande (índice logradouro, numero).
-- Mesmo resultado (agregados equivalentes); 12 s → 0,14 s. Se regiao_endereco for recarregada: select regiao_endereco_rua_recarregar();
-- Aplicada em produção 07/12 em partes (a carga foi feita letra a letra, por causa do tempo da máquina).

create table if not exists public.regiao_endereco_rua (
  busca text not null,
  logradouro text not null,
  municipio text,
  nmin int,
  nmax int,
  bairros text[] not null default '{}'
);
alter table public.regiao_endereco_rua enable row level security;
revoke all on public.regiao_endereco_rua from anon, authenticated;
grant select on public.regiao_endereco_rua to service_role;
comment on table public.regiao_endereco_rua is 'Uma linha por (busca, logradouro, município) de regiao_endereco (Grande SP), para a busca por semelhança do nome não varrer 3,6 mi de endereços (0172). Recarregar com regiao_endereco_rua_recarregar() se regiao_endereco mudar.';

create or replace function public.regiao_endereco_rua_recarregar()
returns bigint language plpgsql set search_path = public, extensions as $f$
declare n bigint;
begin
  truncate regiao_endereco_rua;
  insert into regiao_endereco_rua
  select busca, logradouro, municipio, min(numero), max(numero),
    array_agg(distinct lower(unaccent(coalesce(bairro, distrito, ''))))
  from regiao_endereco group by 1, 2, 3;
  get diagnostics n = row_count;
  analyze regiao_endereco_rua;
  return n;
end $f$;
revoke all on function public.regiao_endereco_rua_recarregar() from public, anon, authenticated;

select public.regiao_endereco_rua_recarregar();
create index if not exists regiao_endereco_rua_trgm on public.regiao_endereco_rua using gin (busca gin_trgm_ops);

create or replace function public.regiao_buscar_endereco(texto text)
 returns table(logradouro text, numero integer, lat double precision, lon double precision, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
 language sql stable set search_path to 'public', 'extensions'
as $function$
with n as (select * from regiao_busca_partes(texto)),
cand as (
  -- 0172: semelhança do nome na tabela de ruas (99 mil linhas), não nos 3,6 mi endereços; mesmo resultado
  select r.logradouro, coalesce(r.municipio, 'São Paulo') mun, max(similarity(r.busca, n.nome)) s,
    (n.tipo is not null and regiao_tipo_logradouro(r.logradouro) = n.tipo) mesmo_tipo,
    (n.num is not null and n.num between min(r.nmin) and max(r.nmax)) cobre,
    (n.mun is not null and coalesce(r.municipio, 'São Paulo') = n.mun) mesmo_mun,
    coalesce(max((select max(word_similarity(n.bairro, b)) from unnest(r.bairros) b)), 0) s_bairro
  from regiao_endereco_rua r, n
  where (r.busca % n.nome or r.busca like '%' || n.nome || '%') and (not n.mun_forte or coalesce(r.municipio, 'São Paulo') = n.mun)
  group by 1, 2, n.tipo, n.num, n.mun
  order by 3 desc, 5 desc, 6 desc, 7 desc, 4 desc, (min(r.municipio) is null) desc limit 24),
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
limit 8 $function$;
