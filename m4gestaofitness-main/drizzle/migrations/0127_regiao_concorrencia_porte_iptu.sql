-- 0127 · Concorrência (INTERNO): porte pelo IPTU nos «pontos» — área construída, unidades e pavimentos do lote (regiao_lote,
-- só a cidade de São Paulo) a até 20 m do concorrente, e se ele fica na capital. O app classifica (1.401+ m² porte grande;
-- 1.000–1.400 porte próximo; prédio com várias unidades = não sei). Sem dados. Reversível: reaplicar a função da 0126.
set search_path = public, extensions;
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
      -- porte pelo IPTU (regiao_lote, só a cidade de São Paulo): lote mais próximo a até 20 m; o app classifica
      -- (1.401+ m² = porte grande; 1.000–1.400 = porte próximo; prédio com várias unidades = não sei)
      'capital', capital,
      'iptu', case when lote_ac is not null then jsonb_build_object('area', round(lote_ac), 'unidades', lote_un, 'pav', lote_pav) end
    ) order by d), '[]'::jsonb)
    from (select w0.*, l.ac_total lote_ac, l.unidades lote_un, l.pav lote_pav,
                 (coalesce(w0.cidade, '') ~* '^s.o paulo' or coalesce(w0.endereco, '') ~* 's.o paulo\s*-\s*sp') capital
          from (select k.*, round(st_distance(k.geom::geography, c.g::geography)) d
                from regiao_concorrente k, c
                where k.status = 'ativa' and k.geom && st_expand(c.g, p_raio / 90000.0) and st_dwithin(k.geom::geography, c.g::geography, p_raio)
                order by d limit 400) w0
          left join lateral (select l.ac_total, l.unidades, l.pav from regiao_lote l
                             where l.geom && st_expand(w0.geom, 0.0003) and l.ac_total is not null
                               and st_dwithin(l.geom::geography, w0.geom::geography, 20)
                             order by l.geom <-> w0.geom limit 1) l on true) w)
);
$$;
revoke all on function public.regiao_concorrencia(float8, float8, int) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia(float8, float8, int) to service_role;
