-- ════════════════════════════════════════════════════════════════════════
-- 0067 — Théo: reuniões com pessoas de FORA do M4 (só o dono).
--
-- Decisão (08/10/2026, Gustavo: «A e B juntos»):
--   A) por e-mail, pelo Google — o convite já existia; agora o Théo avisa
--      quem marcou quando o convidado aceita, recusa ou responde «talvez».
--      Para saber quem consultar, o compromisso guarda os convidados.
--   B) pelo WhatsApp, SEM mensagem a frio: o Théo devolve ao dono um link
--      (wa.me, com um código) para ele mandar à pessoa do próprio WhatsApp.
--      Quando a pessoa toca e envia, foi ELA quem começou a conversa; aí o
--      Théo se apresenta (no primeiro contato) e pede a confirmação com
--      botões. Confirmou: avisa o dono e manda o link 30 min antes.
--      Mensagem de pessoa de fora nunca vai para a IA.
--
-- O que muda no banco, tudo ACRESCENTANDO (banco.md §4.3):
--   1) `assessor_externos` — a agenda de contatos de fora do M4, com o mínimo
--      (nome e telefone; LGPD): quando foi apresentado e se pediu para não
--      receber mais.
--   2) `assessor_convites` — cada convite pelo WhatsApp, com o código do link,
--      o estado e os momentos (link da reunião enviado, dono avisado de que
--      não houve resposta).
--   3) `assessor_compromissos.convidados` — os convidados por e-mail (A).
--   4) o CHECK de `assessor_avisos` aceita 'convite' (a resposta por e-mail)
--      e 'externo' (o link 30 min antes, o «ainda não confirmou»).
--
-- Permissão (banco.md 4.1/4.2): as duas metades revogadas, RLS nas duas
-- tabelas; o webhook e o cron escrevem com `service_role`; o admin lê.
-- Reversível enquanto não houver convite: `drop` das duas tabelas, a coluna
-- sai depois do merge do código, e o CHECK volta à lista anterior.
-- ════════════════════════════════════════════════════════════════════════

-- 1) Contatos de fora do M4
create table if not exists public.assessor_externos (
  id              uuid primary key default gen_random_uuid(),
  telefone        text not null unique check (telefone ~ '^[0-9]{10,15}$'),
  nome            text not null check (btrim(nome) <> '' and char_length(nome) <= 120),
  criado_por      text not null,
  apresentado_em  timestamptz,
  bloqueado_em    timestamptz,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

-- 2) Convites pelo WhatsApp
create table if not exists public.assessor_convites (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique check (codigo ~ '^[A-Z0-9]{6}$'),
  externo_id        uuid not null references public.assessor_externos(id),
  compromisso_id    uuid not null references public.assessor_compromissos(id),
  criado_por        text not null,
  estado            text not null default 'aguardando_contato'
                    check (estado in ('aguardando_contato', 'enviado', 'confirmado', 'recusado', 'cancelado')),
  link_enviado_em   timestamptz,
  cobrado_em        timestamptz,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);
create index if not exists assessor_convites_abertos
  on public.assessor_convites (compromisso_id) where estado in ('aguardando_contato', 'enviado', 'confirmado');

-- 3) Os convidados por e-mail de um compromisso
alter table public.assessor_compromissos
  add column if not exists convidados jsonb;

-- 4) Os tipos de aviso novos
alter table public.assessor_avisos drop constraint if exists assessor_avisos_tipo_check;
alter table public.assessor_avisos
  add constraint assessor_avisos_tipo_check
  check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana', 'tarefa', 'recado', 'notas', 'convite', 'externo'));

-- Permissão: as duas metades, RLS nas duas
alter table public.assessor_externos enable row level security;
alter table public.assessor_convites enable row level security;

revoke all on table public.assessor_externos from public, anon, authenticated;
revoke all on table public.assessor_convites from public, anon, authenticated;

grant select, insert, update, delete on table public.assessor_externos to service_role;
grant select, insert, update, delete on table public.assessor_convites to service_role;

create policy "assessor_externos admin le" on public.assessor_externos
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_externos to authenticated;

create policy "assessor_convites admin le" on public.assessor_convites
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_convites to authenticated;
