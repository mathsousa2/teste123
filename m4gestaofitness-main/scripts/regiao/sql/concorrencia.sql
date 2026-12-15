-- Concorrência do Termômetro (INTERNO): unidades das redes de academia e das academias parceiras de agregadores,
-- com preço de tabela e aceite de Wellhub/TotalPass POR UNIDADE (nunca por rede: varia de unidade para unidade).
-- Três estados por agregador: 'aceita' (com o plano mínimo, se conhecido), 'nao_aceita' (só com indicação clara —
-- página da unidade, diretório do agregador ou informação do Gustavo) e 'nao_sei'. «não sei» ≠ «não aceita».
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
-- academias de bairro do diretório TotalPass (rede = 'independente'): modalidades da página, para separar musculação de estúdio
alter table public.regiao_concorrente add column if not exists modalidades text;
-- porte pelo IPTU, casado pelo ENDEREÇO (CEP + número; senão rua + número) em scripts/regiao/casar_iptu.py — só a capital.
-- iptu_area = soma da área construída no endereço; iptu_unid = contribuintes no endereço (>1 = prédio/galeria); iptu_uso = tipos de uso
alter table public.regiao_concorrente add column if not exists iptu_area numeric, add column if not exists iptu_unid int,
  add column if not exists iptu_pav int, add column if not exists iptu_uso text;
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
  where k.status = 'ativa' and k.rede <> 'independente' and k.geom && st_expand(c.g, p_raio / 90000.0)
    and st_dwithin(k.geom::geography, c.g::geography, p_raio)
),
-- academias e estúdios de bairro que aceitam TotalPass (diretório oficial); ficam fora dos números das redes
i as (
  select k.unidade, k.totalpass_plano, k.modalidades, round(st_distance(k.geom::geography, c.g::geography)) d,
         coalesce(k.modalidades, '') ilike '%muscula%' musc
  from regiao_concorrente k, c
  where k.rede = 'independente' and k.geom && st_expand(c.g, p_raio / 90000.0)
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
  'redes', (select coalesce(jsonb_object_agg(rede, q), '{}'::jsonb) from (select rede, count(*) q from x group by rede) r),
  'independentes', jsonb_build_object(
    'n', (select count(*) from i),
    'musculacao', (select count(*) from i where musc),
    'planos', (select coalesce(jsonb_object_agg(pl, q), '{}'::jsonb) from (select coalesce(totalpass_plano, 'sem plano informado') pl, count(*) q from i where musc group by 1) p),
    'lista', (select coalesce(jsonb_agg(jsonb_build_object('nome', unidade, 'd', d, 'plano', totalpass_plano, 'musculacao', musc) order by musc desc, d), '[]'::jsonb)
              from (select * from i order by musc desc, d limit 12) z)),
  -- tudo no raio com posição, para o mapa e a ficha da academia (redes + outras com TotalPass; até 400, pela distância)
  'pontos', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'rede', rede, 'unidade', unidade, 'endereco', endereco, 'url', url, 'd', d, 'lat', round(st_y(geom)::numeric, 6), 'lon', round(st_x(geom)::numeric, 6),
      'preco_min', preco_min, 'planos', planos, 'modalidades', modalidades, 'coletado_em', coletado_em,
      'wellhub', wellhub_status, 'wellhub_plano', wellhub_plano, 'wellhub_fonte', wellhub_fonte,
      'totalpass', totalpass_status, 'totalpass_plano', totalpass_plano, 'totalpass_fonte', totalpass_fonte,
      -- porte pelo IPTU, casado pelo endereço (casar_iptu.py; só a capital); o app classifica
      -- (1.401+ m² porte grande; 1.000–1.400 porte próximo; várias unidades ou mais de 6.000 m² = não sei)
      'capital', (coalesce(cidade, '') ~* '^s.o paulo' or coalesce(endereco, '') ~* 's.o paulo\s*-\s*sp'),
      'iptu', case when iptu_area is not null then jsonb_build_object('area', round(iptu_area), 'unidades', iptu_unid, 'pav', iptu_pav, 'uso', iptu_uso) end
    ) order by d), '[]'::jsonb)
    from (select k.*, round(st_distance(k.geom::geography, c.g::geography)) d
          from regiao_concorrente k, c
          where k.status = 'ativa' and k.geom && st_expand(c.g, p_raio / 90000.0) and st_dwithin(k.geom::geography, c.g::geography, p_raio)
          order by d limit 400) w)
);
$$;
revoke all on function public.regiao_concorrencia(float8, float8, int) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia(float8, float8, int) to service_role;

-- Como chegar: do endereço até cada concorrente no raio, PELAS RUAS (malha do OpenStreetMap, a mesma da isócrona).
-- a pé e de carro: segundos e metros. Carro sem trânsito (velocidade típica urbana). Chave = id do concorrente.
-- null = não deu para ligar o endereço à malha (fora da cobertura).
create or replace function public.regiao_concorrencia_rotas(p_lat float8, p_lon float8, p_raio int default 1500)
returns jsonb language plpgsql stable set search_path = public, extensions as $$
declare
  c geometry := st_setsrid(st_point(p_lon, p_lat), 4326);
  caixa geometry := st_expand(c, greatest(p_raio, 500) * 1.8 / 100000.0);
  o_pe bigint; o_ca bigint; res jsonb;
begin
  -- ponto da malha = início da via mais próxima (índice gist da via; procurar o NÓ com filtro levava 12 s num raio denso)
  select v.source into o_pe from regiao_via v where v.custo_pe > 0 order by v.geom <-> c limit 1;
  select v.source into o_ca from regiao_via v where greatest(v.custo_carro, v.custo_carro_volta) > 0 order by v.geom <-> c limit 1;
  if o_pe is null or o_ca is null then return null; end if;
  with k as materialized (
    select k.id,
      (select v.source from regiao_via v where v.custo_pe > 0 order by v.geom <-> k.geom limit 1) npe,
      (select v.source from regiao_via v where greatest(v.custo_carro, v.custo_carro_volta) > 0 order by v.geom <-> k.geom limit 1) nca
    from regiao_concorrente k
    where k.status = 'ativa' and k.geom && st_expand(c, p_raio / 90000.0) and st_dwithin(k.geom::geography, c::geography, p_raio)
    order by k.geom <-> c limit 400
  ),
  pe as (
    select r.end_vid no, max(r.agg_cost) s, coalesce(sum(st_length(v.geom::geography)), 0) m
    from pgr_dijkstra(format('select id, source, target, custo_pe cost, custo_pe reverse_cost from regiao_via where geom && %L::geometry', caixa),
                      o_pe, (select array_agg(distinct npe) from k where npe is not null), true) r
    left join regiao_via v on v.id = r.edge group by 1
  ),
  ca as (
    select r.end_vid no, max(r.agg_cost) s, coalesce(sum(st_length(v.geom::geography)), 0) m
    from pgr_dijkstra(format('select id, source, target, custo_carro cost, custo_carro_volta reverse_cost from regiao_via where geom && %L::geometry', caixa),
                      o_ca, (select array_agg(distinct nca) from k where nca is not null), true) r
    left join regiao_via v on v.id = r.edge group by 1
  )
  select coalesce(jsonb_object_agg(k.id, jsonb_build_object(
      'pe_s', round(case when k.npe = o_pe then 0 else pe.s end), 'pe_m', round(case when k.npe = o_pe then 0 else pe.m end),
      'ca_s', round(case when k.nca = o_ca then 0 else ca.s end), 'ca_m', round(case when k.nca = o_ca then 0 else ca.m end))), '{}'::jsonb)
    into res
  from k left join pe on pe.no = k.npe left join ca on ca.no = k.nca;
  return res;
end $$;
revoke all on function public.regiao_concorrencia_rotas(float8, float8, int) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia_rotas(float8, float8, int) to service_role;
