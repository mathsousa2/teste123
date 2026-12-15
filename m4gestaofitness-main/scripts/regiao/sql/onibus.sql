-- Ônibus que passam perto do ponto (GTFS SPTrans, dia útil): paradas a até 300 m; cada linha+sentido conta UMA vez por hora
-- (o máximo entre as paradas próximas), para a mesma linha em duas paradas vizinhas não contar dobrado. Só a capital.
create or replace function public.regiao_onibus_ponto(lat float8, lon float8)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) g),
o as (select o.* from regiao_onibus o, c where o.geom && st_expand(c.g, 0.0033) and st_dwithin(o.geom::geography, c.g::geography, 300)),
l as (select linha, sentido, h, max(o.por_hora[h + 1]) n from o, generate_series(0, 23) h group by 1, 2, 3),
hh as (select h, sum(n)::int n from l group by 1)
select case when not exists (select 1 from o) then jsonb_build_object('paradas', 0, 'linhas', 0, 'por_hora', null) else jsonb_build_object(
  'paradas', (select count(distinct stop_id) from o),
  'linhas', (select count(distinct linha) from o),
  'por_hora', (select jsonb_agg(n order by h) from hh),
  'pico_manha', (select max(n) from hh where h between 6 and 8),
  'noite', (select round(avg(n)) from hh where h between 18 and 19)) end $$;
revoke execute on function public.regiao_onibus_ponto(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_onibus_ponto(float8, float8) to service_role;
