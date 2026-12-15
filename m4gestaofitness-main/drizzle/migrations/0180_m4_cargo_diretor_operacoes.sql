-- 0180 — M4: «Gerente geral» passa a ser «Diretor de operações». 09/12/2026.
-- Pedido do Gustavo (09/12): «Troque Gerente geral por Diretor de operações».
-- Troca também a chave (gerente_geral → diretor_operacoes) para o nome e a chave dizerem a mesma coisa.
-- Medido antes: 0 atuações com gerente_geral; filhos na hierarquia = gerente_unidade e gerente_manutencao.
-- O valor 'gerente_geral' dos enums antigos (care_role, legal_role) passa a corresponder a
-- diretor_operacoes na camada 2.
-- Reversível: o inverso (insere gerente_geral, repõe os superiores, apaga diretor_operacoes).
set search_path = public, extensions;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem)
select 'diretor_operacoes', 'Diretor de operações', escopo, so_leitura, superior, modulos, ordem
  from public.m4_cargos where key = 'gerente_geral';

update public.m4_cargos set superior = 'diretor_operacoes' where superior = 'gerente_geral';
update public.m4_atuacoes set cargo = 'diretor_operacoes' where cargo = 'gerente_geral';

delete from public.m4_cargos where key = 'gerente_geral';
