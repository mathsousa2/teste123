-- Pontos de interesse da área: contagem por tipo e o mais próximo de cada tipo (distância em linha reta do endereço).
create or replace function public.regiao_pontos_area(lat float8, lon float8, area geometry)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) c),
p as (select p.*, st_distance(p.geom::geography, c.c::geography) d from regiao_ponto p, c
      where (p.geom && area and st_intersects(p.geom, area)) or (p.tipo in ('metro','trem','terminal_onibus','parque','shopping','hospital') and st_dwithin(p.geom::geography, c.c::geography, 5000))),
dentro as (select p.* from p where st_intersects(p.geom, area))
select jsonb_build_object(
  'contagem', (select jsonb_object_agg(categoria || '.' || tipo, n) from (select categoria, tipo, count(*) n from dentro group by 1,2) x),
  'mais_proximos', (select jsonb_agg(x order by x.categoria, x.tipo, x.d) from (
      select distinct on (categoria, tipo, rk) categoria, tipo, nome, detalhe, round(d) d, rk from (
        select p.*, row_number() over (partition by categoria, tipo order by d) rk from p) y
      where rk <= case when tipo in ('ponto_onibus','escola_publica','escola_privada','feira_livre') then 3 when tipo in ('his_hmp_alvara', 'projeto_residencial') then 0 else 5 end
      order by categoria, tipo, rk) x),
  'his_hmp', (select jsonb_build_object('alvaras', count(*), 'unidades', sum(coalesce((detalhe->>'unid_his')::int,0) + coalesce((detalhe->>'unid_hmp')::int,0)),
      'por_ano', (select jsonb_object_agg(a, u) from (select left(detalhe->>'deferimento',4) a, sum(coalesce((detalhe->>'unid_his')::int,0)+coalesce((detalhe->>'unid_hmp')::int,0)) u from dentro where tipo='his_hmp_alvara' and detalhe->>'deferimento' >= '2024' group by 1) z))
      from dentro where tipo='his_hmp_alvara' and detalhe->>'deferimento' >= '2024'),
  -- pedidos de alvará de edificação nova residencial (Aprova Digital, 2024–26) sem habite-se no lote: o que pode vir aí
  'projetos', (select jsonb_build_object(
      'mercado', jsonb_build_object('projetos', count(*) filter (where detalhe->>'segmento' = 'mercado'),
                                    'unidades', coalesce(sum((detalhe->>'unidades')::int) filter (where detalhe->>'segmento' = 'mercado'), 0)),
      'his', jsonb_build_object('projetos', count(*) filter (where detalhe->>'segmento' = 'his'),
                                'unidades', coalesce(sum((detalhe->>'unidades')::int) filter (where detalhe->>'segmento' = 'his'), 0)),
      'maiores', (select jsonb_agg(x) from (select (d2.detalhe->>'unidades')::int unidades, d2.detalhe->>'segmento' segmento,
                   d2.detalhe->>'protocolo' protocolo, round(st_distance(d2.geom::geography, c.c::geography)) d
                   from dentro d2, c where d2.tipo = 'projeto_residencial' order by 1 desc limit 5) x))
    from dentro where tipo = 'projeto_residencial'),
  'favelas', (select jsonb_build_object('quantidade', count(*), 'domicilios', sum((detalhe->>'domicilios')::numeric)) from dentro where tipo='favela'),
  'zona_do_endereco', (select sigla from regiao_zona z, c where st_intersects(z.geom, c.c) limit 1)
) $$;
