-- ════════════════════════════════════════════════════════════════════════
-- 0063 — Théo: pendências de cada pessoa e recados para outras pessoas.
--
-- Decisões (07/10/2026, Gustavo): o Théo guarda pendências pessoais e
-- profissionais («resolver tal coisa», «falar com o João amanhã») — anotadas
-- DIRETO, sem «sim»; sem hora, entram no resumo do dia junto com a agenda;
-- pendência recorrente; e recados para outras pessoas pelo nome («avise o
-- Eric e a Leila que temos reunião às 15h») — SEMPRE com «sim», e só o dono
-- pede. Sem grupos. Google Tasks fica para depois; Lembretes da Apple, fora
-- (não há acesso de servidor desde o iOS 13).
--
-- `assessor_tarefas` e não «pendências» no nome da tabela: `assessor_pendencias`
-- já é a proposta que espera «sim». Na conversa e na tela, «pendência».
--
-- 🔴 Só ACRESCENTA (banco.md §4.3: migration que tira coluna, só depois do
-- merge): duas tabelas novas, e dois CHECK que passam a aceitar valores a
-- mais — tudo o que o código no ar grava continua valendo.
--
-- Permissão (banco.md 4.1/4.2): as duas metades revogadas, RLS nas duas
-- tabelas; o webhook e o cron escrevem com `service_role`; o admin aprovado lê.
-- Reversível: `drop table` das duas e os CHECK de volta à lista anterior
-- (enquanto ninguém gravar 'recado' / 'tarefa').
-- ════════════════════════════════════════════════════════════════════════

-- ── Pendências de cada pessoa ──────────────────────────────────────────────
-- `data` nula = sem data (entra no resumo da semana). `hora` nula = sem hora
-- (entra no resumo do dia; quem não tem resumo recebe às 9h). Recorrente:
-- `data` é a PRÓXIMA ocorrência, e anda sozinha. Nada se apaga: concluir é
-- `estado = 'feita'`, desistir é 'cancelada'.
create table if not exists public.assessor_tarefas (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  texto         text not null check (btrim(texto) <> '' and char_length(texto) <= 500),
  data          date,
  hora          time,
  recorrencia   text check (recorrencia in ('diaria', 'dias_uteis', 'semanal', 'mensal')),
  estado        text not null default 'aberta' check (estado in ('aberta', 'feita', 'cancelada')),
  criada_em     timestamptz not null default now(),
  resolvida_em  timestamptz,
  atualizado_em timestamptz not null default now(),
  check (hora is null or data is not null),
  check (recorrencia is null or data is not null)
);
create index if not exists assessor_tarefas_abertas
  on public.assessor_tarefas (telefone, data) where estado = 'aberta';

-- ── Recados agendados para outras pessoas ──────────────────────────────────
-- O recado «agora» sai na hora do «sim» e não precisa de linha aqui (fica em
-- `assessor_avisos` e `assessor_mensagens`). O agendado mora aqui até sair;
-- o recorrente tem `proxima_em` que anda sozinha.
create table if not exists public.assessor_recados (
  id            uuid primary key default gen_random_uuid(),
  de_telefone   text not null,
  para          text[] not null check (cardinality(para) between 1 and 20),
  texto         text not null check (btrim(texto) <> '' and char_length(texto) <= 1000),
  proxima_em    timestamptz,
  recorrencia   text check (recorrencia in ('diaria', 'dias_uteis', 'semanal', 'mensal')),
  estado        text not null default 'agendado' check (estado in ('agendado', 'concluido', 'cancelado')),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists assessor_recados_agendados
  on public.assessor_recados (proxima_em) where estado = 'agendado';

-- ── Os CHECK que passam a aceitar a mais ───────────────────────────────────
alter table public.assessor_pendencias drop constraint if exists assessor_pendencias_acao_check;
alter table public.assessor_pendencias
  add constraint assessor_pendencias_acao_check check (acao in ('criar', 'remarcar', 'cancelar', 'recado'));

alter table public.assessor_avisos drop constraint if exists assessor_avisos_tipo_check;
alter table public.assessor_avisos
  add constraint assessor_avisos_tipo_check
  check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana', 'tarefa', 'recado'));

-- ── Permissão: as duas metades, RLS nas duas ───────────────────────────────
alter table public.assessor_tarefas  enable row level security;
alter table public.assessor_recados  enable row level security;

revoke all on table public.assessor_tarefas  from public, anon, authenticated;
revoke all on table public.assessor_recados  from public, anon, authenticated;

grant select, insert, update, delete on table public.assessor_tarefas  to service_role;
grant select, insert, update, delete on table public.assessor_recados  to service_role;

create policy "assessor_tarefas admin le" on public.assessor_tarefas
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_tarefas to authenticated;

create policy "assessor_recados admin le" on public.assessor_recados
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_recados to authenticated;
