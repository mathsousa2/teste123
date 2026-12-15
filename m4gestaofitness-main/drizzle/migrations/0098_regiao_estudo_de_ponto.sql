-- 0098 · Estudo de ponto (M4 Ferramentas, 26/11/2026) — gerado por scripts/regiao/montar_migration.sh
-- Bases públicas guardadas no banco para estudar qualquer endereço da cidade de SP:
-- IBGE (Censo 2022 por setor, renda do responsável e renda per capita da amostra por área de ponderação),
-- Prefeitura (IPTU 2026, ITBI 2024–26, GeoSampa), Ministério do Trabalho (RAIS 2025), Receita (CNPJ 11/2026, sem MEI)
-- e OpenStreetMap (malha viária para isócronas). Os DADOS entram à parte (scripts/regiao/carregar.sh);
-- esta migration cria só estrutura, segurança e funções.
-- 🔴 Tudo revogado de anon/authenticated: a tela chega pelas server fns (service_role).

create extension if not exists postgis with schema extensions;
create extension if not exists pgrouting with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

set search_path = public, extensions;

CREATE TABLE regiao_area_ponderacao (
    ap text NOT NULL,
    nome text,
    pessoas numeric,
    media numeric,
    mediana numeric
);
CREATE TABLE regiao_cep (
    cep text NOT NULL,
    lotes bigint,
    geom geometry(Point,4326)
);
CREATE TABLE regiao_emprego (
    cep text,
    geom geometry(Point,4326),
    estab integer,
    vinc integer,
    vinc_50mais integer,
    vinc_250mais integer,
    estab_50mais integer,
    por_subsetor jsonb
);
CREATE TABLE regiao_empresa (
    cnpj text NOT NULL,
    nome text,
    cnae text,
    cnae_descricao text,
    matriz boolean,
    abertura date,
    porte text,
    capital_social numeric,
    cep text,
    geom geometry(Point,4326),
    localizado_por text,
    basico text,
    razao_social text
);
CREATE TABLE regiao_endereco (
    logradouro text,
    numero integer,
    geom geometry(Point,4326),
    busca text
);
CREATE TABLE regiao_fonte (
    base text NOT NULL,
    fonte text NOT NULL,
    edicao text NOT NULL,
    carregado_em timestamp with time zone DEFAULT now() NOT NULL,
    linhas bigint
);
CREATE TABLE regiao_indice (
    serie text NOT NULL,
    periodo text NOT NULL,
    valor numeric NOT NULL
);
CREATE TABLE regiao_itbi (
    data date,
    valor numeric,
    natureza text,
    area_construida numeric,
    area_terreno numeric,
    fracao numeric,
    proporcao numeric,
    uso integer,
    desc_uso text,
    padrao integer,
    acc integer,
    setor character varying,
    quadra character varying,
    chave text,
    cd_setor text,
    geom geometry(Point,4326)
);
CREATE TABLE regiao_lote (
    setor character varying,
    quadra character varying,
    chave text,
    uso_geo character varying,
    area_terreno double precision,
    unidades bigint,
    unid_res bigint,
    unid_apto bigint,
    ac_res numeric,
    ac_total numeric,
    ano_res_min integer,
    ano_res_max integer,
    unid_res_por_ano jsonb,
    pav integer,
    vm2_terreno numeric,
    vm2_constr_res numeric,
    padrao_res text,
    tem_terreno_vago boolean,
    geom geometry(Point,4326),
    cd_setor text
);
CREATE TABLE regiao_ponto (
    id bigint NOT NULL,
    categoria text NOT NULL,
    tipo text,
    nome text,
    detalhe jsonb,
    fonte text NOT NULL,
    geom geometry(Point,4326) NOT NULL
);
CREATE SEQUENCE regiao_ponto_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE regiao_ponto_id_seq OWNED BY regiao_ponto.id;
CREATE TABLE regiao_setor (
    cd_setor character varying(15) NOT NULL,
    cd_mun character varying(7),
    nm_mun character varying(50),
    nm_dist character varying(50),
    nm_bairro character varying(254),
    situacao character varying(6),
    area_km2 numeric,
    pessoas bigint,
    domicilios bigint,
    dom_ocupados bigint,
    moradores_por_dom real,
    dom_vagos numeric,
    dom_ocasional numeric,
    moradores numeric,
    homens numeric,
    mulheres numeric,
    idade numeric[],
    idade_h numeric[],
    idade_m numeric[],
    dppo numeric,
    dom_casa numeric,
    dom_casa_vila numeric,
    dom_apto numeric,
    dom_cortico numeric,
    responsaveis numeric,
    renda_media_resp numeric,
    renda_mediana_resp numeric,
    geom geometry(MultiPolygon,4326),
    unid_res_iptu integer,
    area_ponderacao text,
    renda_pc_media numeric,
    renda_pc_mediana numeric
);
CREATE TABLE regiao_via (
    id integer NOT NULL,
    source integer,
    target integer,
    highway character varying,
    name character varying,
    metros numeric,
    custo_pe double precision,
    custo_carro double precision,
    custo_carro_volta double precision,
    geom geometry(LineString,4326)
);
CREATE TABLE regiao_via_no (
    id integer,
    geom geometry(Point,4326)
);
CREATE TABLE regiao_zona (
    id bigint,
    sigla character varying,
    geom geometry(MultiPolygon,4326)
);
ALTER TABLE ONLY regiao_ponto ALTER COLUMN id SET DEFAULT nextval('regiao_ponto_id_seq'::regclass);
ALTER TABLE ONLY regiao_area_ponderacao
    ADD CONSTRAINT regiao_area_ponderacao_pkey PRIMARY KEY (ap);
ALTER TABLE ONLY regiao_cep
    ADD CONSTRAINT regiao_cep_pkey PRIMARY KEY (cep);
ALTER TABLE ONLY regiao_empresa
    ADD CONSTRAINT regiao_empresa_pkey PRIMARY KEY (cnpj);
ALTER TABLE ONLY regiao_fonte
    ADD CONSTRAINT regiao_fonte_pkey PRIMARY KEY (base);
ALTER TABLE ONLY regiao_indice
    ADD CONSTRAINT regiao_indice_pkey PRIMARY KEY (serie, periodo);
ALTER TABLE ONLY regiao_ponto
    ADD CONSTRAINT regiao_ponto_pkey PRIMARY KEY (id);
ALTER TABLE ONLY regiao_via
    ADD CONSTRAINT regiao_via_pkey PRIMARY KEY (id);
ALTER TABLE ONLY regiao_setor
    ADD CONSTRAINT regiao_setor_pkey PRIMARY KEY (cd_setor);
CREATE INDEX regiao_itbi_geom ON regiao_itbi USING gist (geom);
CREATE INDEX regiao_lote_geom ON regiao_lote USING gist (geom);
CREATE INDEX regiao_lote_setor ON regiao_lote USING btree (cd_setor);
CREATE INDEX regiao_emprego_geom ON regiao_emprego USING gist (geom);
CREATE INDEX regiao_empresa_cnae ON regiao_empresa USING btree (cnae);
CREATE INDEX regiao_empresa_geom ON regiao_empresa USING gist (geom);
CREATE INDEX regiao_endereco_busca_numero_idx ON regiao_endereco USING btree (busca, numero);
CREATE INDEX regiao_endereco_trgm ON regiao_endereco USING gin (busca gin_trgm_ops);
CREATE INDEX regiao_ponto_geom ON regiao_ponto USING gist (geom);
CREATE INDEX regiao_via_geom ON regiao_via USING gist (geom);
CREATE INDEX regiao_via_no_geom ON regiao_via_no USING gist (geom);
CREATE INDEX regiao_zona_geom ON regiao_zona USING gist (geom);
CREATE INDEX regiao_setor_geom ON regiao_setor USING gist (geom);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY array['regiao_setor','regiao_area_ponderacao','regiao_lote','regiao_itbi','regiao_ponto','regiao_zona','regiao_endereco','regiao_via','regiao_via_no','regiao_cep','regiao_emprego','regiao_empresa','regiao_indice','regiao_fonte'] LOOP
    EXECUTE format('alter table public.%I enable row level security', t);
    EXECUTE format('revoke all on table public.%I from public, anon, authenticated', t);
    EXECUTE format('grant select on table public.%I to service_role', t);
  END LOOP;
END $$;
revoke all on sequence public.regiao_ponto_id_seq from public, anon, authenticated;

-- ===== isocrona =====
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

-- ===== endereco =====
-- Busca de endereço na cidade de SP pelos lotes do GeoSampa (sem serviço externo).
-- "rua ibitirama 1951" → R IBITIRAMA 1951; aceita abreviação, falta de acento e erro pequeno de digitação.
create or replace function public.regiao_buscar_endereco(texto text)
returns table(logradouro text, numero int, lat float8, lon float8, semelhanca real)
language sql stable set search_path = public, extensions as $$
with t as (
  select lower(unaccent(texto)) t0, (regexp_match(texto, '(\d{1,6})\s*$'))[1]::int num),
n as (
  select trim(regexp_replace(regexp_replace(regexp_replace(t0, '\d{1,6}\s*$', ''), '[,.-]', ' ', 'g'),
    '^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|estrada|estr|largo|lgo|viela|vl|rodovia|rod|passagem|pass)\s+', '')) nome, num from t),
cand as (
  select e.logradouro, max(similarity(e.busca, n.nome)) s
  from regiao_endereco e, n where e.busca % n.nome or e.busca like '%' || n.nome || '%'
  group by e.logradouro order by 2 desc limit 6)
select c.logradouro, x.numero, st_y(x.geom), st_x(x.geom), c.s
from cand c, n, lateral (select e.numero, e.geom from regiao_endereco e where e.logradouro = c.logradouro
  order by abs(e.numero - coalesce(n.num, 0)) limit 1) x
order by c.s desc $$;

-- ===== estudo =====
-- Estudo de ponto: tudo o que as bases dizem sobre uma área (raio, isócrona ou polígono).
-- Recorte dasimétrico: setor cortado pela borda entra pela fração das unidades residenciais do IPTU
-- que caem dentro; setor sem cobertura do IPTU (favela, área informal) entra pela fração de área.
create or replace function public.regiao_estudo_area(area geometry, ano_censo int default 2022)
returns jsonb language sql stable set search_path = public, extensions as $$
with
s as (
  select s.*,
    case
      when st_within(s.geom, area) then 1::numeric
      when coalesce(s.unid_res_iptu,0) > 0 and s.unid_res_iptu >= 0.3 * s.domicilios then
        (select coalesce(sum(l.unid_res),0) from regiao_lote l where l.cd_setor = s.cd_setor and st_intersects(l.geom, area))::numeric / s.unid_res_iptu
      else (st_area(st_intersection(s.geom, area)::geography) / nullif(st_area(s.geom::geography),0))::numeric
    end f,
    case when st_within(s.geom, area) then 'inteiro'
         when coalesce(s.unid_res_iptu,0) > 0 and s.unid_res_iptu >= 0.3 * s.domicilios then 'iptu' else 'area' end metodo
  from regiao_setor s where s.geom && area and st_intersects(s.geom, area)),
pop as (
  select
    round(sum(f*pessoas)) pessoas, round(sum(f*domicilios)) domicilios, round(sum(f*dom_ocupados)) dom_ocupados,
    round(sum(f*dom_vagos)) dom_vagos, round(sum(f*dom_ocasional)) dom_ocasional,
    round(sum(f*homens)) homens, round(sum(f*mulheres)) mulheres,
    round(sum(f*dom_casa)) dom_casa, round(sum(f*dom_casa_vila)) dom_casa_vila, round(sum(f*dom_apto)) dom_apto, round(sum(f*dom_cortico)) dom_cortico,
    round(sum(f*responsaveis*renda_media_resp) / nullif(sum(f*responsaveis) filter (where renda_media_resp is not null),0)) renda_media_resp,
    round(sum(f*pessoas*renda_pc_media) / nullif(sum(f*pessoas) filter (where renda_pc_media is not null),0)) renda_pc_media,
    round(sum(f*pessoas*renda_pc_mediana) / nullif(sum(f*pessoas) filter (where renda_pc_mediana is not null),0)) renda_pc_mediana,
    round(sum(f*responsaveis*renda_media_resp) / nullif(sum(f*pessoas) filter (where renda_media_resp is not null),0)) renda_resp_por_morador,
    -- renda domiciliar = renda per capita da área de ponderação × moradores por domicílio ocupado do setor
    round(sum(f*pessoas*renda_pc_media) / nullif(sum(f*dom_ocupados) filter (where renda_pc_media is not null),0)) renda_dom_media,
    (select jsonb_agg(distinct jsonb_build_object('codigo', a.ap, 'nome', a.nome, 'renda_pc_media', a.media, 'renda_pc_mediana', a.mediana))
       from regiao_area_ponderacao a where a.ap in (select area_ponderacao from s)) areas_ponderacao,
    count(*) setores, count(*) filter (where metodo='inteiro') setores_inteiros, count(*) filter (where metodo='iptu') setores_borda_iptu, count(*) filter (where metodo='area') setores_borda_area,
    round(sum(f*pessoas) filter (where renda_media_resp is null)) pessoas_sem_renda_divulgada
  from s),
idade as (
  select jsonb_agg(jsonb_build_object('faixa', faixa, 'total', round(t), 'homens', round(h), 'mulheres', round(m)) order by i) j from (
    select i, (array['0-4','5-9','10-14','15-19','20-24','25-29','30-39','40-49','50-59','60-69','70+'])[i] faixa,
      sum(f*idade[i]) t, sum(f*idade_h[i]) h, sum(f*idade_m[i]) m
    from s, generate_series(1,11) i group by i) x),
-- renda: pessoas por faixa de renda média do responsável do setor, em salários mínimos de 2022 (R$ 1.212)
renda as (
  select jsonb_agg(jsonb_build_object('faixa', faixa, 'pessoas', round(p)) order by o) j from (
    select o, faixa, sum(f*pessoas) p from (
      select s.*, case when renda_media_resp is null then 0 when renda_media_resp < 2*1212 then 1 when renda_media_resp < 3*1212 then 2
        when renda_media_resp < 5*1212 then 3 when renda_media_resp < 10*1212 then 4 when renda_media_resp < 20*1212 then 5 else 6 end o from s) s2
    join (values (0,'não divulgada'),(1,'até 2 SM'),(2,'2 a 3 SM'),(3,'3 a 5 SM'),(4,'5 a 10 SM'),(5,'10 a 20 SM'),(6,'mais de 20 SM')) v(o2,faixa) on v.o2 = s2.o
    group by o, faixa) x),
l as (select l.*, rs.moradores_por_dom mpd from regiao_lote l left join regiao_setor rs on rs.cd_setor = l.cd_setor
      where l.geom && area and st_intersects(l.geom, area)),
novos as (
  select round(sum(n * peso)) unid, round(sum(n * peso * coalesce(mpd, 2.6))) moradores,
    jsonb_object_agg(ano, n_ano) filter (where ano >= ano_censo - 6) por_ano from (
    select l.mpd, e.key::int ano, e.value::numeric n,
      case when e.key::int > ano_censo then 1 when e.key::int = ano_censo then 0.5 else 0 end peso,
      sum(e.value::numeric) over (partition by e.key) n_ano
    from l, jsonb_each_text(l.unid_res_por_ano) e) u),
imoveis as (
  select sum(unid_res) unid_res, sum(unid_apto) unid_apto, sum(unidades) unidades, count(*) lotes,
    count(*) filter (where tem_terreno_vago) lotes_terreno_vago,
    round(percentile_cont(0.5) within group (order by vm2_terreno)) vm2_terreno_mediana,
    jsonb_object_agg(coalesce(padrao_res,'?'), n_padrao) filter (where padrao_res is not null) unid_res_por_padrao
  from (select l.*, sum(unid_res) over (partition by padrao_res) n_padrao from l) x),
venda as (
  select count(*) vendas, round(percentile_cont(0.5) within group (order by valor)) valor_mediano,
    round(percentile_cont(0.5) within group (order by valor/area_construida) filter (where area_construida >= 15)) m2_mediano,
    count(*) filter (where uso = 20) vendas_apto,
    round(percentile_cont(0.5) within group (order by valor) filter (where uso = 20)) apto_valor_mediano,
    round(percentile_cont(0.5) within group (order by valor/area_construida) filter (where uso = 20 and area_construida >= 15)) apto_m2_mediano,
    count(*) filter (where uso in (10,11,12)) vendas_casa,
    round(percentile_cont(0.5) within group (order by valor) filter (where uso in (10,11,12))) casa_valor_mediano,
    count(*) filter (where uso = 0) vendas_em_terreno,
    count(distinct (setor, quadra, chave)) filter (where uso = 0) lotes_vendidos_em_terreno,
    min(data) desde, max(data) ate
  from regiao_itbi t where t.geom && area and st_intersects(t.geom, area) and t.natureza like '1.%' and t.data >= (select max(data) from regiao_itbi) - interval '12 months'),
ipca as (
  select b.periodo base, a.periodo ate, round(a.valor / b.valor, 4) fator
  from regiao_indice b, regiao_indice a
  where b.serie = 'ipca' and b.periodo = '2022-07' and a.serie = 'ipca' and a.periodo = (select max(periodo) from regiao_indice where serie = 'ipca'))
select jsonb_build_object(
  'renda_corrigida', (select jsonb_build_object('indice', 'IPCA', 'base', ipca.base, 'ate', ipca.ate, 'fator', ipca.fator,
      'renda_pc_media', round(pop.renda_pc_media * ipca.fator), 'renda_pc_mediana', round(pop.renda_pc_mediana * ipca.fator),
      'renda_dom_media', round(pop.renda_dom_media * ipca.fator), 'renda_media_resp', round(pop.renda_media_resp * ipca.fator)) from ipca),
  'area_km2', round((st_area(area::geography)/1e6)::numeric, 3),
  'censo', to_jsonb(pop) || jsonb_build_object('idade', idade.j, 'renda_faixas', renda.j),
  'novos_pos_censo', to_jsonb(novos),
  'populacao_atual', pop.pessoas + coalesce(novos.moradores, 0),
  'densidade_atual_km2', round((pop.pessoas + coalesce(novos.moradores,0)) / nullif(st_area(area::geography)/1e6,0)),
  'imoveis', to_jsonb(imoveis),
  'vendas_12m', to_jsonb(venda))
from pop, idade, renda, novos, imoveis, venda $$;

-- ===== pontos_funcao =====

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
      where rk <= case when tipo in ('ponto_onibus','escola_publica','escola_privada','feira_livre') then 3 when tipo = 'his_hmp_alvara' then 0 else 5 end
      order by categoria, tipo, rk) x),
  'his_hmp', (select jsonb_build_object('alvaras', count(*), 'unidades', sum(coalesce((detalhe->>'unid_his')::int,0) + coalesce((detalhe->>'unid_hmp')::int,0)),
      'por_ano', (select jsonb_object_agg(a, u) from (select left(detalhe->>'deferimento',4) a, sum(coalesce((detalhe->>'unid_his')::int,0)+coalesce((detalhe->>'unid_hmp')::int,0)) u from dentro where tipo='his_hmp_alvara' group by 1) z))
      from dentro where tipo='his_hmp_alvara' and detalhe->>'deferimento' >= '2024'),
  'favelas', (select jsonb_build_object('quantidade', count(*), 'domicilios', sum((detalhe->>'domicilios')::numeric)) from dentro where tipo='favela'),
  'zona_do_endereco', (select sigla from regiao_zona z, c where st_intersects(z.geom, c.c) limit 1)
) $$;

-- ===== empregos =====
-- Empresas e empregos da área: RAIS 2025 (vínculos formais ativos por CEP, sem identificação) e CNPJ (Receita, sem MEI).
create or replace function public.regiao_empregos_area(lat float8, lon float8, area geometry)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) c),
e as (select * from regiao_emprego where geom && area and st_intersects(geom, area)),
sub as (select k::int s, sum(v::numeric) n from e, jsonb_each_text(e.por_subsetor) x(k, v) group by 1),
emp as (select m.*, round(st_distance(m.geom::geography, c.c::geography)) d from regiao_empresa m, c where m.geom && area and st_intersects(m.geom, area))
select jsonb_build_object(
  'rais', jsonb_build_object('empregos', coalesce(sum(e.vinc),0), 'em_50mais', coalesce(sum(e.vinc_50mais),0), 'em_250mais', coalesce(sum(e.vinc_250mais),0),
     'estab_com_empregados', coalesce(sum(e.estab),0), 'estab_50mais', coalesce(sum(e.estab_50mais),0),
     'por_setor', (select jsonb_agg(jsonb_build_object('setor', nome, 'empregos', n) order by n desc) from sub join (values
        (1,'Extrativa mineral'),(2,'Minerais não metálicos'),(3,'Metalurgia'),(4,'Mecânica'),(5,'Elétrico e comunicações'),(6,'Material de transporte'),
        (7,'Madeira e mobiliário'),(8,'Papel e gráfica'),(9,'Borracha, fumo e couro'),(10,'Química'),(11,'Têxtil'),(12,'Calçados'),(13,'Alimentos e bebidas'),
        (14,'Serviços de utilidade pública'),(15,'Construção civil'),(16,'Comércio varejista'),(17,'Comércio atacadista'),(18,'Instituições financeiras'),
        (19,'Serviços técnicos e administrativos'),(20,'Transporte e comunicações'),(21,'Alojamento e alimentação'),(22,'Saúde'),(23,'Ensino'),
        (24,'Administração pública'),(25,'Agropecuária')) v(cod, nome) on v.cod = sub.s)),
  'cnpj', (select jsonb_build_object('ativos', count(*), 'grandes', count(*) filter (where porte = '05'), 'grandes_sedes', count(*) filter (where porte = '05' and matriz),
     'maiores', (select jsonb_agg(x) from (select coalesce(nome, razao_social) nome, cnae_descricao, round(capital_social) capital_social, d, matriz from emp where porte = '05' and matriz and cnae !~ '^(646|68|4110|7020)' order by capital_social desc nulls last limit 15) x),
     'filiais_de_grandes', (select jsonb_agg(x) from (select coalesce(nome, razao_social) nome, cnae_descricao, d from emp where porte = '05' and not matriz and cnae !~ '^(646|68|4110|7020)' order by capital_social desc nulls last limit 15) x),
     'academias', (select jsonb_agg(x order by x.d) from (select coalesce(nome, razao_social) nome, abertura, d, localizado_por from emp where cnae = '9313100') x)) from emp)
) from e $$;

-- ===== estudo_ponto =====
-- Entrada única da tela: ponto + forma da área → tudo (números, entorno e as camadas do mapa em GeoJSON).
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
    'parametros', jsonb_build_object('lat', lat, 'lon', lon, 'tipo', tipo, 'valor', valor));
  return r;
end $$;

revoke execute on function public.regiao_isocrona(float8, float8, int, text) from public, anon, authenticated;
grant execute on function public.regiao_isocrona(float8, float8, int, text) to service_role;
revoke execute on function public.regiao_buscar_endereco(text) from public, anon, authenticated;
grant execute on function public.regiao_buscar_endereco(text) to service_role;
revoke execute on function public.regiao_estudo_area(geometry, int) from public, anon, authenticated;
grant execute on function public.regiao_estudo_area(geometry, int) to service_role;
revoke execute on function public.regiao_pontos_area(float8, float8, geometry) from public, anon, authenticated;
grant execute on function public.regiao_pontos_area(float8, float8, geometry) to service_role;
revoke execute on function public.regiao_empregos_area(float8, float8, geometry) from public, anon, authenticated;
grant execute on function public.regiao_empregos_area(float8, float8, geometry) to service_role;
revoke execute on function public.regiao_estudo(float8, float8, text, int) from public, anon, authenticated;
grant execute on function public.regiao_estudo(float8, float8, text, int) to service_role;
