-- 0184 — M4: terceiro tipo de escopo de cargo («todas, ou só algumas») e a marca «todas as unidades». 09/12/2026.
-- Pedido do Gustavo (09/12): «Gerente de manutenção não é necessariamente para todas as unidades, às vezes
-- ele não alcança todas». Proposta aceita («sim»):
--   · 'empresa'  = sempre a empresa toda (Diretor, Diretor financeiro, Contador, Advogado, Desenvolvedor);
--   · 'flexivel' = começa em todas, pode limitar (Gerente de manutenção, Diretor de operações,
--                  Analista de suporte de TI, Só leitura);
--   · 'unidade'  = obrigatório escolher (os demais).
--   · m4_atuacoes.todas_unidades: «todas» ≠ a lista de todas as unidades de hoje. Quem está em «todas»
--     ganha sozinho a unidade que abrir; quem tem lista não ganha.
-- Regra de coerência (empresa → todas; unidade → lista) fica nas funções de escrita da camada 2.
-- Reversível: update m4_cargos set escopo='empresa' where escopo='flexivel' (e analista_suporte_ti →
--   'unidade'); alter table m4_atuacoes drop column todas_unidades; repor o CHECK antigo.
set search_path = public, extensions;

alter table public.m4_cargos drop constraint m4_cargos_escopo_check;
alter table public.m4_cargos add constraint m4_cargos_escopo_check
  check (escopo in ('empresa', 'flexivel', 'unidade'));

update public.m4_cargos set escopo = 'flexivel'
 where key in ('gerente_manutencao', 'diretor_operacoes', 'analista_suporte_ti', 'leitura');

alter table public.m4_atuacoes add column todas_unidades boolean not null default false;

-- Atuações que existem hoje com cargo de empresa toda ou flexível e sem unidade marcada = «todas».
update public.m4_atuacoes a set todas_unidades = true
  from public.m4_cargos c
 where c.key = a.cargo and c.escopo in ('empresa', 'flexivel')
   and not exists (select 1 from public.m4_atuacao_unidades u where u.atuacao_id = a.id);
