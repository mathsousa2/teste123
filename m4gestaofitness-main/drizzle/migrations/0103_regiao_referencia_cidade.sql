-- 0103 · Estudo de ponto: régua da cidade de SP (médias calculadas com as mesmas bases) para o relatório dizer
-- «acima/abaixo da cidade». regiao_estudo passa a devolver 'referencia'. CREATE OR REPLACE zera o SET da função:
-- o statement_timeout de 30 s (0100) é reaplicado embaixo.
set search_path = public, extensions;
create table if not exists public.regiao_referencia (chave text primary key, valor numeric not null, descricao text not null);
alter table public.regiao_referencia enable row level security;
revoke all on table public.regiao_referencia from public, anon, authenticated;
grant select on table public.regiao_referencia to service_role;
insert into public.regiao_referencia (chave, valor, descricao) values
  ('densidade', 11329, 'moradores por km² na área urbana da cidade (Censo 2022)'),
  ('renda_pc_2022', 2728, 'renda domiciliar per capita média da cidade, jul/2022'),
  ('renda_dom_2022', 7239, 'renda domiciliar média da cidade, jul/2022'),
  ('pct_apto', 33.3, '% das moradias em apartamento'),
  ('pct_b2', 40.4, '% dos domicílios em B2 ou acima (estimativa)'),
  ('pct_15_59', 64.8, '% dos moradores com 15 a 59 anos'),
  ('moradores_por_academia', 1805, 'moradores por academia/estúdio registrado (CNPJ ativo, sem MEI)'),
  ('empregos_por_morador', 0.459, 'empregos formais por morador'),
  ('apto_preco', 433593, 'preço típico (mediana) de apartamento vendido em 12 meses')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;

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
    'parametros', jsonb_build_object('lat', lat, 'lon', lon, 'tipo', tipo, 'valor', valor));
  return r;
end $$;

revoke execute on function public.regiao_estudo(float8, float8, text, int) from public, anon, authenticated;
grant execute on function public.regiao_estudo(float8, float8, text, int) to service_role;
alter function public.regiao_estudo(float8, float8, text, int) set statement_timeout = '30s';
