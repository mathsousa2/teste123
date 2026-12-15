-- Endereço do cadastro mais perto de um ponto (até 120 m) — usado quando a busca vem por NOME de lugar (Google):
-- o estudo e o relatório mostram o NOSSO endereço, nunca o conteúdo do Google. Capital (IPTU) e Grande SP (CNEFE).
create index if not exists regiao_endereco_geom on public.regiao_endereco using gist (geom);
create or replace function public.regiao_endereco_proximo(lat float8, lon float8)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
language sql stable set search_path = public, extensions as $$
  select e.logradouro, e.numero, st_y(e.geom), st_x(e.geom), 1::real, e.bairro, e.distrito, e.cep, false, coalesce(e.municipio, 'São Paulo')
  from regiao_endereco e
  -- caixa de ~130 m pelo índice, depois a distância de verdade
  where e.geom && st_expand(st_setsrid(st_point(regiao_endereco_proximo.lon, regiao_endereco_proximo.lat), 4326), 0.0013)
    and st_dwithin(e.geom::geography, st_setsrid(st_point(regiao_endereco_proximo.lon, regiao_endereco_proximo.lat), 4326)::geography, 120)
  order by e.geom <-> st_setsrid(st_point(regiao_endereco_proximo.lon, regiao_endereco_proximo.lat), 4326)
  limit 1 $$;
