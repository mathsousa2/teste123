-- 0101 · Estudo de ponto: classes de renda (termômetro A–E), estimadas por setor.
-- Pedido do Gustavo (26/11/2026) a partir dos relatórios DS Fitness/Geofusion (faixas A++ … D/E).
-- Validado contra o IBGE (tabela 10296, renda per capita da cidade de SP): 0 a 2,5 pontos por faixa acima de ½ SM;
-- subestima ~6 pontos os sem renda/até ½ SM (o Censo não põe na média quem não tem renda). Dados entram à parte.
set search_path = public, extensions;
create table public.regiao_setor_classe (cd_setor character varying(15) primary key, ds double precision[], sm double precision[]);
alter table public.regiao_setor_classe enable row level security;
revoke all on table public.regiao_setor_classe from public, anon, authenticated;
grant select on table public.regiao_setor_classe to service_role;
create or replace function public.regiao_fi(x float8) returns float8 language sql immutable as $$
  -- Φ(x) pela aproximação de Abramowitz–Stegun 26.2.17 (erro < 7,5e-8)
  select case when x > 8 then 1 when x < -8 then 0 when x < 0 then 1 - public.regiao_fi(-x) else
    1 - (exp(-x*x/2) / sqrt(2*pi())) * (t*(0.319381530 + t*(-0.356563782 + t*(1.781477937 + t*(-1.821255978 + t*1.330274429)))))
  end from (select 1 / (1 + 0.2316419 * abs(x)) t) z $$;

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
-- classes de renda (estimativa por setor, regiao_setor_classe): fração de domicílios, pesada pelos domicílios ocupados dentro da área
classes as (
  select
    (select jsonb_agg(jsonb_build_object('classe', nome, 'faixa', faixa, 'pct', round((100 * v)::numeric, 1)) order by i) from (
       select i, sum(s.f * s.dom_ocupados * c.ds[i]) / nullif(sum(s.f * s.dom_ocupados), 0) v
       from s join regiao_setor_classe c using (cd_setor), generate_series(1, 7) i group by i) x
     join (values (1,'D/E','até R$ 1.912'),(2,'C2','R$ 1.912 a 3.587'),(3,'C1','R$ 3.587 a 6.200'),(4,'B2','R$ 6.200 a 10.755'),
                  (5,'B1','R$ 10.755 a 20.983'),(6,'A+','R$ 20.983 a 36.511'),(7,'A++','mais de R$ 36.511')) v(i2, nome, faixa) on v.i2 = x.i) ds,
    (select jsonb_agg(jsonb_build_object('classe', nome, 'faixa', faixa, 'pct', round((100 * v)::numeric, 1)) order by i) from (
       select i, sum(s.f * s.dom_ocupados * c.sm[i]) / nullif(sum(s.f * s.dom_ocupados), 0) v
       from s join regiao_setor_classe c using (cd_setor), generate_series(1, 5) i group by i) x
     join (values (1,'E','até 2 SM'),(2,'D','2 a 4 SM'),(3,'C','4 a 10 SM'),(4,'B','10 a 20 SM'),(5,'A','mais de 20 SM')) v(i2, nome, faixa) on v.i2 = x.i) sm),
ipca as (
  select b.periodo base, a.periodo ate, round(a.valor / b.valor, 4) fator
  from regiao_indice b, regiao_indice a
  where b.serie = 'ipca' and b.periodo = '2022-07' and a.serie = 'ipca' and a.periodo = (select max(periodo) from regiao_indice where serie = 'ipca'))
select jsonb_build_object(
  'renda_corrigida', (select jsonb_build_object('indice', 'IPCA', 'base', ipca.base, 'ate', ipca.ate, 'fator', ipca.fator,
      'renda_pc_media', round(pop.renda_pc_media * ipca.fator), 'renda_pc_mediana', round(pop.renda_pc_mediana * ipca.fator),
      'renda_dom_media', round(pop.renda_dom_media * ipca.fator), 'renda_media_resp', round(pop.renda_media_resp * ipca.fator)) from ipca),
  'classes', (select jsonb_build_object('ds', classes.ds, 'sm', classes.sm) from classes),
  'area_km2', round((st_area(area::geography)/1e6)::numeric, 3),
  'censo', to_jsonb(pop) || jsonb_build_object('idade', idade.j, 'renda_faixas', renda.j),
  'novos_pos_censo', to_jsonb(novos),
  'populacao_atual', pop.pessoas + coalesce(novos.moradores, 0),
  'densidade_atual_km2', round((pop.pessoas + coalesce(novos.moradores,0)) / nullif(st_area(area::geography)/1e6,0)),
  'imoveis', to_jsonb(imoveis),
  'vendas_12m', to_jsonb(venda))
from pop, idade, renda, novos, imoveis, venda $$;

revoke execute on function public.regiao_fi(float8) from public, anon, authenticated;
grant execute on function public.regiao_fi(float8) to service_role;
-- regiao_estudo_area: assinatura igual → CREATE OR REPLACE preserva a ACL da 0098; reafirmada por garantia.
revoke execute on function public.regiao_estudo_area(geometry, int) from public, anon, authenticated;
grant execute on function public.regiao_estudo_area(geometry, int) to service_role;
