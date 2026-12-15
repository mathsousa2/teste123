-- 0107 · Estudo de ponto: endereço do cadastro mais perto de um ponto (busca por NOME de lugar via Google cai no nosso endereço).
-- Índice espacial novo em regiao_endereco (~60 MB, 1,5 mi linhas).
set search_path = public, extensions;
create index if not exists regiao_endereco_geom on public.regiao_endereco using gist (geom);
create or replace function public.regiao_endereco_proximo(lat float8, lon float8)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean)
language sql stable set search_path = public, extensions as $$
  select e.logradouro, e.numero, st_y(e.geom), st_x(e.geom), 1::real, e.bairro, e.distrito, e.cep, false
  from regiao_endereco e
  where st_dwithin(e.geom::geography, st_setsrid(st_point(regiao_endereco_proximo.lon, regiao_endereco_proximo.lat), 4326)::geography, 120)
  order by e.geom <-> st_setsrid(st_point(regiao_endereco_proximo.lon, regiao_endereco_proximo.lat), 4326)
  limit 1 $$;
revoke execute on function public.regiao_endereco_proximo(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_endereco_proximo(float8, float8) to service_role;
