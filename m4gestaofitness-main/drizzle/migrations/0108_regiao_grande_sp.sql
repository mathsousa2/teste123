-- 0108 · Estudo de ponto na GRANDE SP + ônibus, estações, projetos e mercado potencial (estrutura e funções; os dados
-- grandes — endereços CNEFE, domicílios, CEPs, RAIS, CNPJ e GTFS — sobem pelo carregador, como na 0098).
-- Aditiva: colunas novas (municipio, nulo = capital), tabelas novas (regiao_municipio, regiao_onibus) com RLS; regiao_buscar_endereco e
-- regiao_endereco_proximo mudam o RETURNS TABLE (+ municipio) → DROP + CREATE e as permissões refeitas embaixo.
-- Reversível: apagar as linhas com municipio não nulo / uso_geo = 'cnefe' / tipo = 'projeto_residencial' e voltar as funções da 0107.
set search_path = public, extensions;
create table if not exists public.regiao_municipio (cd_mun text primary key, nome text not null, busca text not null, capital boolean not null default false);
alter table public.regiao_municipio enable row level security;
revoke all on table public.regiao_municipio from public, anon, authenticated;
grant select on table public.regiao_municipio to service_role;
insert into public.regiao_municipio (cd_mun, nome, busca, capital) values ('3503901', 'Arujá', 'aruja', 'f'), ('3505708', 'Barueri', 'barueri', 'f'), ('3506607', 'Biritiba Mirim', 'biritiba mirim', 'f'), ('3509007', 'Caieiras', 'caieiras', 'f'), ('3509205', 'Cajamar', 'cajamar', 'f'), ('3510609', 'Carapicuíba', 'carapicuiba', 'f'), ('3513009', 'Cotia', 'cotia', 'f'), ('3513801', 'Diadema', 'diadema', 'f'), ('3515004', 'Embu das Artes', 'embu das artes', 'f'), ('3515103', 'Embu-Guaçu', 'embu-guacu', 'f'), ('3515707', 'Ferraz de Vasconcelos', 'ferraz de vasconcelos', 'f'), ('3516309', 'Francisco Morato', 'francisco morato', 'f'), ('3516408', 'Franco da Rocha', 'franco da rocha', 'f'), ('3518305', 'Guararema', 'guararema', 'f'), ('3518800', 'Guarulhos', 'guarulhos', 'f'), ('3522208', 'Itapecerica da Serra', 'itapecerica da serra', 'f'), ('3522505', 'Itapevi', 'itapevi', 'f'), ('3523107', 'Itaquaquecetuba', 'itaquaquecetuba', 'f'), ('3525003', 'Jandira', 'jandira', 'f'), ('3526209', 'Juquitiba', 'juquitiba', 'f'), ('3528502', 'Mairiporã', 'mairipora', 'f'), ('3529401', 'Mauá', 'maua', 'f'), ('3530607', 'Mogi das Cruzes', 'mogi das cruzes', 'f'), ('3534401', 'Osasco', 'osasco', 'f'), ('3539103', 'Pirapora do Bom Jesus', 'pirapora do bom jesus', 'f'), ('3539806', 'Poá', 'poa', 'f'), ('3543303', 'Ribeirão Pires', 'ribeirao pires', 'f'), ('3544103', 'Rio Grande da Serra', 'rio grande da serra', 'f'), ('3545001', 'Salesópolis', 'salesopolis', 'f'), ('3546801', 'Santa Isabel', 'santa isabel', 'f'), ('3547304', 'Santana de Parnaíba', 'santana de parnaiba', 'f'), ('3547809', 'Santo André', 'santo andre', 'f'), ('3548708', 'São Bernardo do Campo', 'sao bernardo do campo', 'f'), ('3548807', 'São Caetano do Sul', 'sao caetano do sul', 'f'), ('3549953', 'São Lourenço da Serra', 'sao lourenco da serra', 'f'), ('3550308', 'São Paulo', 'sao paulo', 't'), ('3552502', 'Suzano', 'suzano', 'f'), ('3552809', 'Taboão da Serra', 'taboao da serra', 'f'), ('3556453', 'Vargem Grande Paulista', 'vargem grande paulista', 'f') on conflict (cd_mun) do nothing;

alter table public.regiao_endereco add column if not exists municipio text;
alter table public.regiao_emprego add column if not exists municipio text;
alter table public.regiao_empresa add column if not exists municipio text;
create index if not exists regiao_endereco_geom on public.regiao_endereco using gist (geom);

create table if not exists public.regiao_onibus (stop_id text, nome text, linha text, sentido text, por_hora int[] not null, geom geometry(Point,4326) not null);
create index if not exists regiao_onibus_geom on public.regiao_onibus using gist (geom);
alter table public.regiao_onibus enable row level security;
revoke all on table public.regiao_onibus from public, anon, authenticated;
grant select on table public.regiao_onibus to service_role;

drop function if exists public.regiao_buscar_endereco(text);
drop function if exists public.regiao_endereco_proximo(float8, float8);
-- Busca de endereço na capital (lotes do IPTU/GeoSampa) e na Grande SP (CNEFE/IBGE), sem serviço externo.
-- "rua ibitirama 1951" → R IBITIRAMA 1951; "av jurua 253 barueri" → AVENIDA JURUA 253, Barueri (município depois do número filtra).
-- A chave é logradouro + MUNICÍPIO (a mesma rua existe em várias cidades). Número que não existe no cadastro é INTERPOLADO entre
-- os vizinhos da mesma calçada (mesma paridade) — só com vizinho dos DOIS lados; senão vem o número existente mais perto.
-- Nome comparado normalizado dos dois lados (regiao_normaliza_logradouro). municipio nulo na tabela = capital.
-- tipo do logradouro reduzido a uma sigla (rua → r, avenida/av → av …) para desempatar «avenida juruá» de «rua juruá»
create or replace function public.regiao_tipo_logradouro(t text) returns text
language sql immutable set search_path = public, extensions as $f$
  select case (regexp_match(lower(unaccent(coalesce(t, ''))), '^\s*([a-z]+)'))[1]
    when 'r' then 'r' when 'rua' then 'r' when 'av' then 'av' when 'avenida' then 'av' when 'al' then 'al' when 'alameda' then 'al'
    when 'tv' then 'tv' when 'travessa' then 'tv' when 'pc' then 'pc' when 'pca' then 'pc' when 'praca' then 'pc'
    when 'estr' then 'estr' when 'est' then 'estr' when 'estrada' then 'estr' when 'rod' then 'rod' when 'rodovia' then 'rod'
    when 'lgo' then 'lgo' when 'largo' then 'lgo' when 'vl' then 'vl' when 'viela' then 'vl' end $f$;

create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real, bairro text, distrito text, cep text, aproximado boolean, municipio text)
language sql stable set search_path = public, extensions as $$
with t as (select lower(unaccent(texto)) t0),
p as (  -- «nome, número [- município]»; sem número, o texto todo é o nome
  select coalesce(m[1], t0) nome0, m[2]::int num, nullif(trim(regexp_replace(coalesce(m[3], ''), '^[\s,\-]+', '')), '') resto
  from t, lateral (select regexp_match(t0, '^(.*?)[\s,]+(\d{1,6})\s*(.*)$') m) x),
mu as (select (select rm.nome from regiao_municipio rm where p.resto is not null and (p.resto = rm.busca or p.resto like '%' || rm.busca || '%')
               order by length(rm.busca) desc limit 1) mun from p),
n as (select regiao_normaliza_logradouro(p.nome0) nome, p.num, mu.mun, regiao_tipo_logradouro(p.nome0) tipo from p, mu),
cand as (
  -- desempate: mesmo tipo digitado (avenida × rua), depois a capital
  select e.logradouro, coalesce(e.municipio, 'São Paulo') mun, max(similarity(e.busca, n.nome)) s,
    (n.tipo is not null and regiao_tipo_logradouro(e.logradouro) = n.tipo) mesmo_tipo
  from regiao_endereco e, n
  where (e.busca % n.nome or e.busca like '%' || n.nome || '%') and (n.mun is null or coalesce(e.municipio, 'São Paulo') = n.mun)
  group by 1, 2, n.tipo order by 3 desc, 4 desc, (min(e.municipio) is null) desc limit 24),
x as (
  select c.logradouro, c.mun, c.s, c.mesmo_tipo, n.num,
    (select e.numero from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and e.numero = n.num limit 1) exato,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and n.num is not null and e.numero < n.num and e.numero % 2 = n.num % 2 order by e.numero desc limit 1) antes,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun and n.num is not null and e.numero > n.num and e.numero % 2 = n.num % 2 order by e.numero limit 1) depois,
    (select e from regiao_endereco e where e.logradouro = c.logradouro and coalesce(e.municipio, 'São Paulo') = c.mun order by abs(e.numero - coalesce(n.num, 0)) limit 1) perto
  from cand c, n),
y as (select x.*, (x.exato is not null or x.antes is null or x.depois is null) direto from x)
select y.logradouro,
  case when y.direto then (y.perto).numero else y.num end,
  st_y(g), st_x(g), y.s,
  case when y.direto then (y.perto).bairro else coalesce((y.antes).bairro, (y.depois).bairro, (y.perto).bairro) end,
  case when y.direto then (y.perto).distrito else coalesce((y.antes).distrito, (y.depois).distrito, (y.perto).distrito) end,
  case when y.direto then (y.perto).cep else coalesce((y.antes).cep, (y.depois).cep, (y.perto).cep) end,
  not y.direto,
  y.mun
from y, lateral (select case
    when y.direto then (y.perto).geom
    else st_lineinterpolatepoint(st_makeline((y.antes).geom, (y.depois).geom),
           (y.num - (y.antes).numero)::float8 / nullif((y.depois).numero - (y.antes).numero, 0))
  end g) q
order by y.s desc, y.mesmo_tipo desc, (y.exato is not null) desc, (y.mun = 'São Paulo') desc
limit 8 $$;

-- Endereço do cadastro mais perto de um ponto (até 120 m) — usado quando a busca vem por NOME de lugar (Google):
-- o estudo e o relatório mostram o NOSSO endereço, nunca o conteúdo do Google. Capital (IPTU) e Grande SP (CNEFE).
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

-- Réguas novas (dados, não código). Fontes: Censo 2022 + RAIS 2025 somados na Grande SP (39 municípios); GTFS SPTrans
-- (média de 3.000 endereços sorteados da capital); POF 2017-2018 (IBGE, tabela 6715, estado de SP, «2.1.8.4 Recreações
-- e esportes», R$ de jan/2018, por classe de salário mínimo do Censo); Vigitel 2023 (Ministério da Saúde, tabelas 23 e 24).
insert into public.regiao_referencia (chave, valor, descricao) values
  ('rmsp_densidade', 7082, 'Grande SP: moradores por km² na área urbana (Censo 2022)'),
  ('rmsp_renda_pc_2022', 2315, 'Grande SP: renda domiciliar per capita média, jul/2022'),
  ('rmsp_renda_dom_2022', 6303, 'Grande SP: renda domiciliar média, jul/2022'),
  ('rmsp_pct_apto', 34.7, 'Grande SP: % das moradias em apartamento'),
  ('rmsp_pct_b2', 36.3, 'Grande SP: % dos domicílios em B2 ou acima (estimativa)'),
  ('rmsp_pct_15_59', 66.9, 'Grande SP: % dos moradores com 15 a 59 anos'),
  ('rmsp_empregos_por_morador', 0.381, 'Grande SP: empregos formais localizados por morador'),
  ('rmsp_moradores_por_academia', 2092, 'Grande SP: moradores por academia/estúdio registrado (9.911 CNPJ ativos sem MEI, CNAE 9313-1)'),
  ('onibus_pico', 49, 'capital: ônibus/hora no pico da manhã a até 300 m de um endereço (média)'),
  ('onibus_noite', 40, 'capital: ônibus/hora entre 18h e 20h a até 300 m de um endereço (média)'),
  ('pof_fator', 1.563, 'IPCA jan/2018 → out/2026 (7706,59 / 4930,72)'),
  ('pof_e', 9.21, 'POF SP: recreação e esportes, R$/mês por família, até 2 SM (jan/2018)'),
  ('pof_d', 10.8, 'POF SP: idem, 2 a 4 SM (média das faixas da POF que cobrem a classe)'),
  ('pof_c', 27.2, 'POF SP: idem, 4 a 10 SM'),
  ('pof_b', 84.0, 'POF SP: idem, 10 a 20 SM'),
  ('pof_a', 151.9, 'POF SP: idem, mais de 20 SM'),
  ('vig_sp', 36.9, 'Vigitel 2023: % de adultos ativos no tempo livre (150 min/semana), capital de SP'),
  ('vig_sp_h', 38.4, 'Vigitel 2023: idem, homens, capital de SP'),
  ('vig_sp_m', 35.6, 'Vigitel 2023: idem, mulheres, capital de SP'),
  ('vig_capitais', 40.6, 'Vigitel 2023: idem, conjunto das capitais'),
  ('vig_18_24', 55.7, 'Vigitel 2023: idem, 18 a 24 anos (capitais)'),
  ('vig_25_34', 46.9, 'Vigitel 2023: idem, 25 a 34 anos (capitais)'),
  ('vig_35_44', 40.8, 'Vigitel 2023: idem, 35 a 44 anos (capitais)'),
  ('vig_45_54', 38.0, 'Vigitel 2023: idem, 45 a 54 anos (capitais)'),
  ('vig_55_64', 30.2, 'Vigitel 2023: idem, 55 a 64 anos (capitais)'),
  ('vig_65', 26.9, 'Vigitel 2023: idem, 65 anos ou mais (capitais)')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;

-- permissões: só o servidor (service_role) chama; o navegador nunca
revoke execute on function public.regiao_tipo_logradouro(text) from public, anon, authenticated;
grant execute on function public.regiao_tipo_logradouro(text) to service_role;
revoke execute on function public.regiao_buscar_endereco(text) from public, anon, authenticated;
grant execute on function public.regiao_buscar_endereco(text) to service_role;
revoke execute on function public.regiao_endereco_proximo(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_endereco_proximo(float8, float8) to service_role;
revoke execute on function public.regiao_onibus_ponto(float8, float8) from public, anon, authenticated;
grant execute on function public.regiao_onibus_ponto(float8, float8) to service_role;
revoke execute on function public.regiao_pontos_area(float8, float8, geometry) from public, anon, authenticated;
grant execute on function public.regiao_pontos_area(float8, float8, geometry) to service_role;
revoke execute on function public.regiao_estudo(float8, float8, text, int) from public, anon, authenticated;
grant execute on function public.regiao_estudo(float8, float8, text, int) to service_role;
alter function public.regiao_buscar_endereco(text) set statement_timeout = '15s';
alter function public.regiao_estudo(float8, float8, text, int) set statement_timeout = '30s';

-- Entradas por dia útil nas estações do Metrô (mediana ago/2025–jul/2026; Metrô SP via pacote metrosp, CRAN) → detalhe do ponto.
-- Casa pelo nome sem acento/hífen/espaço; «Jardim São Paulo-Ayrton Senna» pelo começo do nome. Dado, reversível: tirar a chave entradas_du.
with e(nome, entradas) as (values ('Palmeiras-Barra Funda', 143100), ('República', 121700), ('Luz', 108600), ('Consolação', 99600), ('Santo Amaro', 98175), ('Capão Redondo', 97543), ('Chácara Klabin', 89642), ('Santa Cruz', 85300), ('Tamanduateí', 79300), ('Tatuapé', 74000), ('Brás', 70300), ('Jabaquara', 69000), ('Corinthians-Itaquera', 66800), ('Tucuruvi', 57500), ('Artur Alvim', 53800), ('Vila Sônia', 51625), ('Anhangabaú', 50800), ('Brigadeiro', 50800), ('São Bento', 49700), ('Trianon-Masp', 49400), ('Santana', 49300), ('Carrão', 48300), ('Portuguesa-Tietê', 42200), ('Sacomã', 41300), ('Butantã', 39384), ('Belém', 37200), ('Campo Limpo', 36878), ('Faria Lima', 35557), ('Largo Treze', 33617), ('São Joaquim', 32700), ('Conceição', 30300), ('Higienópolis - Mackenzie', 29036), ('Bresser-Moóca', 28800), ('Penha', 27700), ('Vila Matilde', 27300), ('Vergueiro', 26900), ('Saúde', 26000), ('Marechal Deodoro', 25500), ('Oscar Freire', 25447), ('São Paulo - Morumbi', 24852), ('Giovanni Gronchi', 23433), ('Santa Cecília', 23000), ('Patriarca', 22600), ('Japão-Liberdade', 22400), ('Vila Madalena', 22300), ('Paulista', 22260), ('Clínicas', 22200), ('Moema', 21552), ('Guilhermina-Esperança', 21500), ('Vila Mariana', 20000), ('Fradique Coutinho', 19889), ('Armênia', 19500), ('Alto do Ipiranga', 19400), ('Eucaliptos', 18804), ('Brooklin', 18732), ('São Mateus', 17500), ('Sé', 16200), ('Tiradentes', 15700), ('São Judas', 15600), ('Praça da Árvore', 15600), ('Santos-Imigrantes', 15400), ('Vila das Belezas', 15158), ('Pedro II', 15000), ('Campo Belo', 14174), ('Adolfo Pinheiro', 13834), ('Paraíso', 13600), ('Jardim Colonial', 13400), ('Parada Inglesa', 13300), ('Ana Rosa', 13000), ('AACD-Servidor', 12776), ('Borba Gato', 12746), ('Jardim São Paulo-Ayrton Senna', 12000), ('Hospital São Paulo', 11844), ('Carandiru', 11700), ('Vila Prudente', 11000), ('Pinheiros', 10750), ('Sumaré', 10400), ('Sapopemba', 9700), ('Oratório', 7600), ('Vila União', 6100), ('Alto da Boa Vista', 5990), ('Vila Tolstói', 5800), ('São Lucas', 5400), ('Jardim Planalto', 5000), ('Fazenda da Juta', 4700), ('Camilo Haddad', 4000)),
k as (select entradas, regexp_replace(lower(unaccent(nome)), '[^a-z0-9]', '', 'g') k from e)
update public.regiao_ponto p set detalhe = coalesce(p.detalhe, '{}'::jsonb) || jsonb_build_object('entradas_du', k.entradas)
from k where p.tipo = 'metro' and (regexp_replace(lower(unaccent(p.nome)), '[^a-z0-9]', '', 'g') = k.k
  or (k.k like 'jardimsaopaulo%' and regexp_replace(lower(unaccent(p.nome)), '[^a-z0-9]', '', 'g') like 'jardimsaopaulo%'));
