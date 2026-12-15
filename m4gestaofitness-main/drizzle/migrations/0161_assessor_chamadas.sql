-- 0161 · Chamadas do Matheus IV e o prazo das pendências (05/12/2026).
--
-- assessor_tarefas.modo: «prazo» (passou a data = atrasada) ou «lembrar»
--   (passou a data = «ficou de ontem», nunca «atrasada»). Nulo nas antigas =
--   prazo, o comportamento de antes.
-- assessor_tarefas.aguarda_prazo: a pendência foi anotada sem data e o
--   Matheus IV perguntou «Para quando?» — a próxima resposta pode ser a data.
-- assessor_avisos.completo: a versão inteira do aviso que saiu como chamada
--   (template fora da janela de 24 h); o botão «Ver…» devolve este texto.
--
-- Reversível: só colunas novas, nulas ou com padrão; nada existente muda.

alter table public.assessor_tarefas
  add column if not exists modo text,
  add column if not exists aguarda_prazo boolean not null default false;

alter table public.assessor_tarefas
  drop constraint if exists assessor_tarefas_modo_check;
alter table public.assessor_tarefas
  add constraint assessor_tarefas_modo_check check (modo is null or modo in ('prazo','lembrar'));

alter table public.assessor_avisos
  add column if not exists completo text;
