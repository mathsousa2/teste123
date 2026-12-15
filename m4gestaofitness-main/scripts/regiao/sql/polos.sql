-- Polos de fluxo: o que traz gente até a porta do ponto, a pé. «Na porta» = até 300 m; «caminhável» = 300 a 800 m.
-- Transporte (estações com entradas/dia, terminais), trabalho (empregos formais em volta), estudo (faculdades), saúde
-- (hospitais), compra (shoppings e hipermercados). Fontes: GeoSampa (capital), OpenStreetMap (fora dela e faculdades),
-- Metrô (entradas), RAIS, CNPJ. A força de cada tipo é calibrada com os check-ins da rede Gaviões (regiao_referencia polo_*).
create or replace function public.regiao_polos(lat float8, lon float8)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) g),
p as (
  select p.tipo, p.nome, p.detalhe, round(st_distance(p.geom::geography, c.g::geography)) d, p.geom
  from regiao_ponto p, c
  where p.geom && st_expand(c.g, 0.009) and st_dwithin(p.geom::geography, c.g::geography, 800)
    and ((p.categoria = 'transporte' and p.tipo in ('metro', 'trem', 'terminal_onibus')) or p.tipo in ('shopping', 'hospital', 'faculdade'))),
hiper as (
  select 'hipermercado'::text tipo, coalesce(e.nome, e.razao_social) nome, null::jsonb detalhe, round(st_distance(e.geom::geography, c.g::geography)) d, e.geom
  from regiao_empresa e, c
  -- hipermercado de verdade: CNAE 4711-3/01 e porte grande (bomboniere e mercadinho também se cadastram com esse código)
  where e.cnae = '4711301' and e.porte = '05' and e.geom && st_expand(c.g, 0.009) and st_dwithin(e.geom::geography, c.g::geography, 800)),
todos as (select * from p union all select * from hiper),
-- RAIO-X do polo: empresas com o MESMO endereço (CNPJ localizado no lote — shopping até 120 m do ponto do polo; demais até 60 m),
-- academias/estúdios entre elas e as marcas mais fortes (maior capital social com nome fantasia)
rx as (
  select t.tipo, t.nome, t.d, jsonb_build_object(
    'empresas', count(e.*), 'academias', count(e.*) filter (where e.cnae = '9313100'),
    'academias_nomes', (array_agg(distinct coalesce(e.nome, e.razao_social)) filter (where e.cnae = '9313100'))[1:3],
    'marcas', (select (array_agg(m.nome order by m.cap desc))[1:5] from (select distinct on (upper(e2.nome)) e2.nome, coalesce(e2.capital_social, 0) cap
                 from regiao_empresa e2 where e2.nome is not null and e2.geom && st_expand(t.geom, 0.0015)
                   and st_dwithin(e2.geom::geography, t.geom::geography, case when t.tipo = 'shopping' then 120 else 60 end)
                   and e2.nome !~* '^(filial|loja|agencia|condominio|fundo de|est |[0-9])' order by upper(e2.nome), e2.capital_social desc nulls last) m
               where true limit 1)) raiox
  from todos t
  left join regiao_empresa e on e.geom && st_expand(t.geom, 0.0015)
    and st_dwithin(e.geom::geography, t.geom::geography, case when t.tipo = 'shopping' then 120 else 60 end)
  group by t.tipo, t.nome, t.d, t.geom),
emp as (select coalesce(sum(vinc) filter (where st_dwithin(e.geom::geography, c.g::geography, 300)), 0) porta, coalesce(sum(vinc), 0) caminhavel
        from regiao_emprego e, c where e.geom && st_expand(c.g, 0.009) and st_dwithin(e.geom::geography, c.g::geography, 800))
select jsonb_build_object(
  'lista', (select coalesce(jsonb_agg(jsonb_build_object('tipo', x.tipo, 'nome', x.nome, 'd', x.d, 'faixa', case when x.d <= 300 then 'porta' else 'caminhavel' end,
              'entradas_du', (x.detalhe->>'entradas_du')::int,
              -- shoppings da capital: lojas, vagas e ABL do GeoSampa
              'lojas', (x.detalhe->>'lojas')::int, 'vagas', (x.detalhe->>'vagas')::int, 'abl_m2', (x.detalhe->>'abl_m2')::int,
              'raiox', rx.raiox) order by x.d), '[]'::jsonb)
            from (select distinct on (tipo, coalesce(nome, d::text)) * from todos order by tipo, coalesce(nome, d::text), d) x
            left join rx on rx.tipo = x.tipo and rx.nome is not distinct from x.nome and rx.d = x.d),
  'empregos_300', (select porta from emp), 'empregos_800', (select caminhavel from emp),
  'entradas_800', (select coalesce(sum((detalhe->>'entradas_du')::int), 0) from (select distinct on (nome) detalhe from p where tipo = 'metro' order by nome, d) z),
  'onibus_pico', (regiao_onibus_ponto(lat, lon))->'pico_manha') $$;
revoke execute on function public.regiao_polos(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_polos(float8, float8) to service_role;
