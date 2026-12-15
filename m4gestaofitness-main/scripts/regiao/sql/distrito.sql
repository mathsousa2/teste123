-- Distrito do endereço (o recorte que estudos de terceiros costumam usar), com as MESMAS bases do estudo,
-- para o relatório mostrar «distrito × área estudada». Distrito = o do setor censitário que contém o ponto.
create or replace function public.regiao_distrito_ponto(lat float8, lon float8)
returns jsonb language sql stable set search_path = public, extensions as $$
with p as (select st_setsrid(st_point(lon, lat), 4326) g),
d as (select s.nm_mun, s.nm_dist from regiao_setor s, p where s.geom && p.g and st_intersects(s.geom, p.g) limit 1),
s as (select s.* from regiao_setor s join d on s.nm_mun = d.nm_mun and s.nm_dist = d.nm_dist),
ipca as (
  select round(a.valor / b.valor, 4) fator from regiao_indice b, regiao_indice a
  where b.serie = 'ipca' and b.periodo = '2022-07' and a.serie = 'ipca' and a.periodo = (select max(periodo) from regiao_indice where serie = 'ipca'))
select jsonb_build_object(
  'municipio', (select nm_mun from d), 'distrito', (select nm_dist from d),
  'pessoas', sum(pessoas), 'area_km2', round(sum(area_km2), 2),
  'densidade', round(sum(pessoas) / nullif(sum(area_km2), 0)),
  'domicilios', sum(domicilios), 'dom_ocupados', sum(dom_ocupados),
  'moradores_por_dom', round(sum(pessoas)::numeric / nullif(sum(dom_ocupados), 0), 2),
  'pct_15_59', round(100 * sum(idade[4] + idade[5] + idade[6] + idade[7] + idade[8] + idade[9]) / nullif(sum(idade[1] + idade[2] + idade[3] + idade[4] + idade[5] + idade[6] + idade[7] + idade[8] + idade[9] + idade[10] + idade[11]), 0), 1),
  'pct_apto', round(100 * sum(dom_apto) / nullif(sum(dppo), 0), 1),
  'renda_pc_2022', round(sum(pessoas * renda_pc_media) / nullif(sum(pessoas) filter (where renda_pc_media is not null), 0)),
  'renda_dom_2022', round(sum(pessoas * renda_pc_media) / nullif(sum(dom_ocupados) filter (where renda_pc_media is not null), 0)),
  'renda_pc', round((select fator from ipca) * sum(pessoas * renda_pc_media) / nullif(sum(pessoas) filter (where renda_pc_media is not null), 0)),
  'renda_dom', round((select fator from ipca) * sum(pessoas * renda_pc_media) / nullif(sum(dom_ocupados) filter (where renda_pc_media is not null), 0)),
  'pct_b2', (select round((100 * sum(s2.dom_ocupados * (c.ds[4] + c.ds[5] + c.ds[6] + c.ds[7])) / nullif(sum(s2.dom_ocupados), 0))::numeric, 1)
             from s s2 join regiao_setor_classe c using (cd_setor)))
from s
having count(*) > 0 $$;
revoke execute on function public.regiao_distrito_ponto(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_distrito_ponto(float8, float8) to service_role;
