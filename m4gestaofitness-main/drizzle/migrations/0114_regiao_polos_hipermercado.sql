-- 0114 · Polos de fluxo: hipermercado só com porte grande (CNAE 4711-3/01 também traz bomboniere e mercadinho — achado na Mercês).
set search_path = public, extensions;
create or replace function public.regiao_polos(lat float8, lon float8)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) g),
p as (
  select p.tipo, p.nome, p.detalhe, round(st_distance(p.geom::geography, c.g::geography)) d
  from regiao_ponto p, c
  where p.geom && st_expand(c.g, 0.009) and st_dwithin(p.geom::geography, c.g::geography, 800)
    and ((p.categoria = 'transporte' and p.tipo in ('metro', 'trem', 'terminal_onibus')) or p.tipo in ('shopping', 'hospital', 'faculdade'))),
hiper as (
  select 'hipermercado'::text tipo, coalesce(e.nome, e.razao_social) nome, null::jsonb detalhe, round(st_distance(e.geom::geography, c.g::geography)) d
  from regiao_empresa e, c
  -- hipermercado de verdade: CNAE 4711-3/01 e porte grande (bomboniere e mercadinho também se cadastram com esse código)
  where e.cnae = '4711301' and e.porte = '05' and e.geom && st_expand(c.g, 0.009) and st_dwithin(e.geom::geography, c.g::geography, 800)),
todos as (select * from p union all select * from hiper),
emp as (select coalesce(sum(vinc) filter (where st_dwithin(e.geom::geography, c.g::geography, 300)), 0) porta, coalesce(sum(vinc), 0) caminhavel
        from regiao_emprego e, c where e.geom && st_expand(c.g, 0.009) and st_dwithin(e.geom::geography, c.g::geography, 800))
select jsonb_build_object(
  'lista', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'nome', nome, 'd', d, 'faixa', case when d <= 300 then 'porta' else 'caminhavel' end,
              'entradas_du', (detalhe->>'entradas_du')::int) order by d), '[]'::jsonb)
            from (select distinct on (tipo, coalesce(nome, d::text)) * from todos order by tipo, coalesce(nome, d::text), d) x),
  'empregos_300', (select porta from emp), 'empregos_800', (select caminhavel from emp),
  'entradas_800', (select coalesce(sum((detalhe->>'entradas_du')::int), 0) from (select distinct on (nome) detalhe from p where tipo = 'metro' order by nome, d) z),
  'onibus_pico', (regiao_onibus_ponto(lat, lon))->'pico_manha') $$;
revoke execute on function public.regiao_polos(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_polos(float8, float8) to service_role;
