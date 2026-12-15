-- 0183 — M4: cargos de unidade de academia (valem para TODAS as academias, não só a Gaviões). 09/12/2026.
-- Pedido do Gustavo (09/12): «As academias Gaviões têm Consultor de vendas, Estagiário recepção,
-- Professor de musculação, Estagiário de musculação, Auxiliar de limpeza» + «não só as Gaviões, mas as
-- academias como um todo». O catálogo m4_cargos já é um só para todas as empresas.
--   · «Professor» → «Professor de musculação» e «Estagiário» → «Estagiário de musculação» (chaves novas;
--     medido antes: 0 atuações com professor/estagiario).
--   · Novos, todos POR UNIDADE e abaixo do Gerente de unidade: Consultor de vendas, Estagiário de
--     recepção, Auxiliar de limpeza. (Estagiário de recepção abaixo do Gerente de unidade, não do
--     Consultor de vendas: a confirmar com ele.)
--   · Módulos em aberto ('{}'): marca-se por pessoa.
-- Na camada 2, care_role 'professor'/'estagiario' correspondem a professor_musculacao/estagiario_musculacao.
-- Reversível: o inverso (repor professor/estagiario, apagar os cinco).
set search_path = public, extensions;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem) values
  ('professor_musculacao',  'Professor de musculação',  'unidade', false, 'gerente_unidade',      array['care'], 80),
  ('estagiario_musculacao', 'Estagiário de musculação', 'unidade', false, 'professor_musculacao', array['care'], 90),
  ('consultor_vendas',      'Consultor de vendas',      'unidade', false, 'gerente_unidade',      '{}', 82),
  ('estagiario_recepcao',   'Estagiário de recepção',   'unidade', false, 'gerente_unidade',      '{}', 84),
  ('auxiliar_limpeza',      'Auxiliar de limpeza',      'unidade', false, 'gerente_unidade',      '{}', 86);

update public.m4_atuacoes set cargo = 'professor_musculacao'  where cargo = 'professor';
update public.m4_atuacoes set cargo = 'estagiario_musculacao' where cargo = 'estagiario';
delete from public.m4_cargos where key = 'estagiario';
delete from public.m4_cargos where key = 'professor';
