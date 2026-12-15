-- ════════════════════════════════════════════════════════════════════════
-- 0064 — Théo: cobrar o combinado.
--
-- Decisão (08/10/2026, Gustavo, sugestões 2 e 3): o que ficou combinado numa
-- reunião vira, de uma vez, pendência do dono e recado para cada pessoa; e o
-- recado que pede algo com prazo põe na lista do dono «conferir com Fulano»
-- naquele dia. Se o Fulano disser ao Théo que fez, a pendência fecha sozinha e
-- o dono é avisado.
--
-- A cobrança É uma pendência do dono (`assessor_tarefas`), com quem ela
-- espera: `aguarda_telefone` / `aguarda_nome`. Nada de tabela nova — ela
-- aparece no resumo do dia e no aviso das 9h como qualquer outra.
--
-- 🔴 Só ACRESCENTA (banco.md §4.3): duas colunas que aceitam nulo e um índice.
-- O código no ar não as lê nem as escreve. RLS e permissões da tabela não mudam.
-- Reversível: `drop column` das duas enquanto nenhuma cobrança existir.
-- ════════════════════════════════════════════════════════════════════════

alter table public.assessor_tarefas
  add column if not exists aguarda_telefone text,
  add column if not exists aguarda_nome     text;

-- Quem fala com o Théo: «tem algo esperando resposta MINHA?» a cada mensagem.
create index if not exists assessor_tarefas_aguardando
  on public.assessor_tarefas (aguarda_telefone) where estado = 'aberta' and aguarda_telefone is not null;
