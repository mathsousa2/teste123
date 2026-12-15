-- Classes de renda por setor (ESTIMATIVA): o Censo 2022 publica, por setor, média e mediana da renda do responsável.
-- Supondo renda log-normal: mediana = e^μ, média = e^(μ+σ²/2) ⇒ σ² = 2·ln(média/mediana).
-- Passa a domiciliar escalando pela razão (renda domiciliar média do setor ÷ renda média do responsável), mesma forma (σ).
-- Fração de domicílios em cada faixa = Φ((ln b − μ)/σ) − Φ((ln a − μ)/σ). Rendas de jul/2022 corrigidas pelo IPCA até o último mês.
-- Faixas «ds» = as dos relatórios DS Fitness/Geofusion (R$ de 2026); «sm» = IBGE por salários mínimos de 2022 (R$ 1.212).
create or replace function public.regiao_fi(x float8) returns float8 language sql immutable as $$
  -- Φ(x) pela aproximação de Abramowitz–Stegun 26.2.17 (erro < 7,5e-8)
  select case when x > 8 then 1 when x < -8 then 0 when x < 0 then 1 - public.regiao_fi(-x) else
    1 - (exp(-x*x/2) / sqrt(2*pi())) * (t*(0.319381530 + t*(-0.356563782 + t*(1.781477937 + t*(-1.821255978 + t*1.330274429)))))
  end from (select 1 / (1 + 0.2316419 * abs(x)) t) z $$;

drop table if exists regiao_setor_classe;
create table regiao_setor_classe as
with f as (select a.valor / b.valor fator from regiao_indice a, regiao_indice b
           where a.serie='ipca' and b.serie='ipca' and b.periodo='2022-07' and a.periodo=(select max(periodo) from regiao_indice where serie='ipca')),
s as (
  select s.cd_setor, s.renda_media_resp m, s.renda_mediana_resp md,
    s.renda_pc_media * s.pessoas / nullif(s.dom_ocupados, 0) dom_m
  from regiao_setor s where s.renda_media_resp > 0 and s.renda_mediana_resp > 0),
p as (
  select cd_setor,
    ln(md * coalesce(dom_m / m, 1) * (select fator from f)) mu,           -- mediana domiciliar em R$ de hoje
    sqrt(greatest(2 * ln(greatest(m / md, 1.0001)), 0.09)) sg             -- σ mínimo 0,3 (setor muito homogêneo)
  from s)
select cd_setor,
  array(select greatest(regiao_fi((ln(b) - mu)/sg) - regiao_fi((ln(a) - mu)/sg), 0)
        from unnest(array[1, 1912, 3587, 6200, 10755, 20983, 36511], array[1912, 3587, 6200, 10755, 20983, 36511, 1e9]) v(a, b)) ds,
  array(select greatest(regiao_fi((ln(b) - (mu - ln((select fator from f))))/sg) - regiao_fi((ln(a) - (mu - ln((select fator from f))))/sg), 0)
        from unnest(array[1, 2*1212, 4*1212, 10*1212, 20*1212], array[2*1212, 4*1212, 10*1212, 20*1212, 1e9]) v(a, b)) sm
from p;
alter table regiao_setor_classe add primary key (cd_setor);
