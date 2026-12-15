-- Estudo de ponto: o ponto de entrada (raio, a pé, de carro) — junta área, entorno, empregos, régua e cobertura.
create or replace function public.regiao_estudo(lat float8, lon float8, tipo text, valor int)
returns jsonb language plpgsql stable set search_path = public, extensions as $$
declare area geometry; r jsonb;
begin
  if lat not between -24.1 and -23.1 or lon not between -47.3 and -45.6 then
    raise exception 'ponto fora da área coberta (Grande São Paulo)';
  end if;
  area := case tipo
    when 'raio' then st_buffer(st_setsrid(st_point(lon, lat), 4326)::geography, least(greatest(valor, 100), 5000), 'quad_segs=32')::geometry
    when 'pe' then regiao_isocrona(lat, lon, least(greatest(valor, 1), 30), 'pe')
    when 'carro' then regiao_isocrona(lat, lon, least(greatest(valor, 1), 20), 'carro')
  end;
  if area is null then raise exception 'tipo de área inválido ou isócrona vazia: % %', tipo, valor; end if;
  r := regiao_estudo_area(area) || jsonb_build_object(
    'entorno', regiao_pontos_area(lat, lon, area),
    'onibus', regiao_onibus_ponto(lat, lon),
    'polos', regiao_polos(lat, lon),
    'empregos', regiao_empregos_area(lat, lon, area),
    'area_geojson', st_asgeojson(st_simplifypreservetopology(area, 0.00002), 6)::jsonb,
    'setores_geojson', (select jsonb_build_object('type','FeatureCollection','features', coalesce(jsonb_agg(jsonb_build_object(
        'type','Feature','geometry', st_asgeojson(st_simplifypreservetopology(s.geom, 0.00003), 6)::jsonb,
        'properties', jsonb_build_object('cd', s.cd_setor, 'pessoas', s.pessoas, 'dens', round(s.pessoas / nullif(s.area_km2, 0)),
           'renda', s.renda_media_resp, 'apto', round(100.0 * s.dom_apto / nullif(s.dppo, 0))))), '[]'::jsonb))
      from regiao_setor s where s.geom && area and st_intersects(s.geom, area)),
    'pontos_geojson', (select jsonb_build_object('type','FeatureCollection','features', coalesce(jsonb_agg(jsonb_build_object(
        'type','Feature','geometry', st_asgeojson(p.geom, 6)::jsonb,
        'properties', jsonb_build_object('categoria', p.categoria, 'tipo', p.tipo, 'nome', p.nome))), '[]'::jsonb))
      from regiao_ponto p where p.geom && area and st_intersects(p.geom, area) and p.tipo <> 'ponto_onibus'),
    'referencia', (select jsonb_object_agg(rr.chave, rr.valor) from regiao_referencia rr),
    -- o que existe neste lugar: IPTU, vendas (ITBI), GeoSampa e alvarás são só da capital; Censo, CNPJ, RAIS e ruas, Grande SP inteira
    'cobertura', (with p as (select s.cd_mun from regiao_setor s where s.geom && st_setsrid(st_point(lon, lat), 4326)
                               and st_intersects(s.geom, st_setsrid(st_point(lon, lat), 4326)) limit 1),
                       c as (select m.capital, sum(s.pessoas * st_area(st_intersection(s.geom, area)) / nullif(st_area(s.geom), 0)) pes
                             from regiao_setor s join regiao_municipio m using (cd_mun)
                             where s.geom && area and st_intersects(s.geom, area) group by 1)
                  select jsonb_build_object(
                    'municipio', (select m.nome from p join regiao_municipio m using (cd_mun)),
                    'capital', coalesce((select m.capital from p join regiao_municipio m using (cd_mun)), false),
                    'pct_pop_capital', round(100 * coalesce((select pes from c where capital), 0) / nullif((select sum(pes) from c), 0)),
                    'coberto', exists (select 1 from p join regiao_municipio m using (cd_mun)))),
    'parametros', jsonb_build_object('lat', lat, 'lon', lon, 'tipo', tipo, 'valor', valor));
  return r;
end $$;
