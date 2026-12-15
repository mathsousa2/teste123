-- 0179 — M4: catálogo de cargos — entra Diretor financeiro, sai Sócio investidor. 09/12/2026.
-- Pedido do Gustavo (09/12): «Temos Diretor Financeiro também, pode apagar sócio-investidor/investidor».
-- Medido antes: 0 atuações com socio_investidor; 0 linhas em user_roles e legal_user_roles com esse papel;
-- nenhum cargo com superior = socio_investidor. Os valores dos enums antigos (app_role, legal_role) e as
-- ~30 referências no código saem na camada 2, junto com as tabelas antigas.
-- ⚠️ Não confundir com as COTAS de sócio (`user_units.participation_pct`): isso é dado de participação,
-- não cargo, e não é tocado aqui.
-- Reversível: delete from m4_cargos where key='diretor_financeiro'; e reinserir
--   ('socio_investidor','Sócio investidor','empresa',true,'diretor','{}',20).
set search_path = public, extensions;

delete from public.m4_cargos
 where key = 'socio_investidor'
   and not exists (select 1 from public.m4_atuacoes where cargo = 'socio_investidor');

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem)
values ('diretor_financeiro', 'Diretor financeiro', 'empresa', false, 'diretor', '{}', 20);
