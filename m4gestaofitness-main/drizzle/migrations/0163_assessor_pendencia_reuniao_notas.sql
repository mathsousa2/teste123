-- 0163 · Etapa 2 das chamadas do Matheus IV (05/12/2026): anotações na
-- pendência e pendência ligada a uma reunião da agenda.
--
-- notas: o que a pessoa anotou junto (telefone, assunto, valor) — aparece no
-- aviso da pendência. reuniao_*: o evento do Google a que a pendência pertence
-- — aparece no lembrete daquela reunião (título e início guardados para
-- mostrar sem consultar o Google).
--
-- Reversível: colunas novas e nulas; nada existente muda.

alter table public.assessor_tarefas
  add column if not exists notas text,
  add column if not exists reuniao_evento_id text,
  add column if not exists reuniao_titulo text,
  add column if not exists reuniao_inicio timestamptz;

create index if not exists assessor_tarefas_reuniao_idx
  on public.assessor_tarefas (reuniao_evento_id)
  where reuniao_evento_id is not null and estado = 'aberta';
