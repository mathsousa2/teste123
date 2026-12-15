-- 0119 · Concorrência do Termômetro (INTERNO): tabela regiao_concorrente (unidades das redes, preço de tabela, aceite de Wellhub/TotalPass
-- POR UNIDADE: aceita | nao_aceita | nao_sei) e função regiao_concorrencia(lat, lon, raio). Sem dados: a carga vem depois em lotes (comum.sh).
-- Reversível: drop function regiao_concorrencia(float8,float8,int); drop table regiao_concorrente.
set search_path = public, extensions;

create table if not exists public.regiao_concorrente (
  id bigserial primary key,
  rede text not null,                 -- 'Smart Fit', 'BlueFit'…; academia de bairro vinda do diretório = 'independente'
  unidade text not null,
  endereco text, bairro text, cidade text, uf text, cep text,
  geom geometry(Point, 4326),
  localizado_por text,                -- 'site' (lat/lon da rede), 'endereco' (CNEFE), 'cep', 'google'
  status text not null default 'ativa',          -- ativa | em_breve | pre_venda | corporativa (dentro de empresa) | verificar
  planos jsonb,                       -- [{"nome": "...", "valor": 119.9, "promo": 99}]  (valor = preço cheio por mês)
  preco_min numeric,                  -- menor plano de MUSCULAÇÃO aberto ao público, por mês (preço cheio; anual cobrado por mês vale;
                                      -- fora: day pass, diária, estudante, natação, pilates, turno, personal…)
  matricula numeric,
  wellhub_status text not null default 'nao_sei' check (wellhub_status in ('aceita', 'nao_aceita', 'nao_sei')),
  wellhub_plano text, wellhub_fonte text,
  totalpass_status text not null default 'nao_sei' check (totalpass_status in ('aceita', 'nao_aceita', 'nao_sei')),
  totalpass_plano text, totalpass_fonte text,
  cnpj text,                          -- casado com regiao_empresa quando der (nome + ≤ 150 m)
  url text, coletado_em date not null,
  unique (rede, unidade, cidade)
);
create index if not exists regiao_concorrente_geom on public.regiao_concorrente using gist (geom);
alter table public.regiao_concorrente enable row level security;
revoke all on table public.regiao_concorrente from public, anon, authenticated;
grant select on table public.regiao_concorrente to service_role;

-- Concorrência num raio (padrão 1,5 km): lista por distância + resumo por agregador/plano e faixa de preço.
create or replace function public.regiao_concorrencia(p_lat float8, p_lon float8, p_raio int default 1500)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(p_lon, p_lat), 4326) g),
x as (
  select k.*, round(st_distance(k.geom::geography, c.g::geography)) d
  from regiao_concorrente k, c
  where k.status = 'ativa' and k.geom && st_expand(c.g, p_raio / 90000.0)
    and st_dwithin(k.geom::geography, c.g::geography, p_raio)
)
select jsonb_build_object(
  'raio', p_raio,
  'n', (select count(*) from x),
  'lista', (select coalesce(jsonb_agg(jsonb_build_object(
      'rede', rede, 'unidade', unidade, 'endereco', endereco, 'd', d, 'preco_min', preco_min, 'planos', planos,
      'wellhub', wellhub_status, 'wellhub_plano', wellhub_plano, 'totalpass', totalpass_status, 'totalpass_plano', totalpass_plano
    ) order by d), '[]'::jsonb) from (select * from x order by d limit 40) y),
  'wellhub', jsonb_build_object(
    'aceita', (select count(*) from x where wellhub_status = 'aceita'),
    'nao_aceita', (select count(*) from x where wellhub_status = 'nao_aceita'),
    'nao_sei', (select count(*) from x where wellhub_status = 'nao_sei'),
    'planos', (select coalesce(jsonb_object_agg(pl, q), '{}'::jsonb) from (select coalesce(wellhub_plano, 'sem plano informado') pl, count(*) q
               from x where wellhub_status = 'aceita' group by 1) p)),
  'totalpass', jsonb_build_object(
    'aceita', (select count(*) from x where totalpass_status = 'aceita'),
    'nao_aceita', (select count(*) from x where totalpass_status = 'nao_aceita'),
    'nao_sei', (select count(*) from x where totalpass_status = 'nao_sei'),
    'planos', (select coalesce(jsonb_object_agg(pl, q), '{}'::jsonb) from (select coalesce(totalpass_plano, 'sem plano informado') pl, count(*) q
               from x where totalpass_status = 'aceita' group by 1) p)),
  'nenhum_agregador', (select count(*) from x where wellhub_status = 'nao_aceita' and totalpass_status = 'nao_aceita'),
  'preco', (select case when count(preco_min) = 0 then null else jsonb_build_object(
              'n', count(preco_min), 'min', min(preco_min), 'mediana', percentile_disc(0.5) within group (order by preco_min), 'max', max(preco_min),
              'mais_barata', (select jsonb_build_object('rede', rede, 'unidade', unidade, 'd', d, 'preco', preco_min) from x where preco_min is not null order by preco_min, d limit 1))
            end from x),
  'redes', (select coalesce(jsonb_object_agg(rede, q), '{}'::jsonb) from (select rede, count(*) q from x group by rede) r)
);
$$;
revoke all on function public.regiao_concorrencia(float8, float8, int) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia(float8, float8, int) to service_role;
