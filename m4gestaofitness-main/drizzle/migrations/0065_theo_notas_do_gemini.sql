-- ════════════════════════════════════════════════════════════════════════
-- 0065 — Théo: as anotações do Gemini no Meet viram proposta de tarefas.
--
-- Decisão (08/10/2026, Gustavo): «1/2 válidos» — além de colar as anotações
-- no WhatsApp, o Théo lê SOZINHO as anotações do Gemini de cada reunião que
-- termina (Meet REST API `conferenceRecords.smartNotes`, escopo
-- `meetings.space.readonly`; o documento pelo Drive com `drive.meet.readonly`,
-- que só alcança arquivos criados pelo Meet) e manda ao dono os próximos
-- passos, perguntando se anota os dele e manda os recados dos outros.
--
-- Cada anotação é avisada uma vez: a chave em `assessor_avisos` é o nome do
-- smart note, com o tipo novo 'notas'.
--
-- 🔴 Só ACRESCENTA (banco.md §4.3): o CHECK passa a aceitar um valor a mais.
-- Reversível: o CHECK de volta à lista anterior enquanto ninguém gravar 'notas'.
-- ════════════════════════════════════════════════════════════════════════

alter table public.assessor_avisos drop constraint if exists assessor_avisos_tipo_check;
alter table public.assessor_avisos
  add constraint assessor_avisos_tipo_check
  check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana', 'tarefa', 'recado', 'notas'));
