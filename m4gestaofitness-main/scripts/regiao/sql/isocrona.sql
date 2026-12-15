-- Isócrona: área alcançável em N minutos a pé ou de carro pela malha do OpenStreetMap.
-- Vias alcançadas + faixa de 60 m (a pé) / 80 m (carro) de cada lado — onde estão os lotes servidos por elas.
-- Velocidades de carro são de trânsito urbano típico (sem dado de trânsito em tempo real).
create or replace function public.regiao_isocrona(lat float8, lon float8, minutos int, modo text)
returns geometry language plpgsql stable set search_path = public, extensions as $$
declare
  c geometry := st_setsrid(st_point(lon, lat), 4326);
  limite float8 := minutos * 60;
  raio_m float8 := case when modo = 'pe' then limite * 1.4 else limite * 14 end;
  caixa geometry := st_expand(c, raio_m / 100000.0);
  origem int; faixa float8 := case when modo = 'pe' then 60 else 80 end;
  sql_vias text; resultado geometry;
begin
  if modo not in ('pe','carro') then raise exception 'modo inválido: %', modo; end if;
  select n.id into origem from regiao_via_no n
    where exists (select 1 from regiao_via v where (v.source = n.id or v.target = n.id) and (case when modo='pe' then v.custo_pe else greatest(v.custo_carro, v.custo_carro_volta) end) > 0)
    order by n.geom <-> c limit 1;
  sql_vias := format('select id, source, target, %s cost, %s reverse_cost from regiao_via where geom && %L::geometry',
    case when modo='pe' then 'custo_pe' else 'custo_carro' end, case when modo='pe' then 'custo_pe' else 'custo_carro_volta' end, caixa);
  with alc as (select node, agg_cost from pgr_drivingDistance(sql_vias, origem, limite, true)),
  vias as (select v.geom from regiao_via v join alc a on a.node = v.source join alc b on b.node = v.target where v.geom && caixa),
  u as (select st_union(st_buffer(geom::geography, faixa, 'quad_segs=4')::geometry) g from vias)
  select st_multi(st_collect(st_makepolygon(st_exteriorring(d.geom)))) into resultado from u, st_dump(u.g) d;
  return resultado;
end $$;
