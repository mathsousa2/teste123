-- ════════════════════════════════════════════════════════════════════════
-- 0062 — Assessor: cada pessoa configura o próprio assessor pelo WhatsApp.
--
-- Decisões (07/10/2026, Gustavo): antecedência de lembrete por pessoa (pode
-- ser mais de um aviso), mudar o lembrete de um compromisso depois, e — só
-- para o dono — lembrar também o que foi criado direto no Google; resumo do
-- dia, da noite e da semana no horário que a pessoa escolher; configuração
-- pedida pelo WhatsApp vale direto (não mexe na agenda, não pede «sim»).
--
-- 1) `assessor_compromissos`: o lembrete vira LISTA. `lembretes_minutos`
--    nulo = a regra da pessoa; '{}' = nenhum. As colunas do lembrete único
--    saem — MEDIDO antes de aplicar: a tabela tinha 0 linhas (o assessor está
--    no ar mas não configurado), então nada se perde; o `update` abaixo copia
--    o que houvesse, por princípio.
-- 2) `assessor_preferencias`: uma linha por número.
-- 3) `assessor_lembretes_google`: o lembrete escolhido para um evento que o
--    assessor NÃO criou (só o dono escolhe; o código confere).
-- 4) `assessor_avisos`: todo aviso automático (lembrete e resumo) com chave
--    única — reivindicada ANTES do envio, para duas execuções do cron não
--    mandarem o mesmo aviso. Resolvido sem resultado = «não sei» (§3).
--
-- Permissão (banco.md 4.1/4.2): as duas metades revogadas, RLS em todas; o
-- cron e o webhook escrevem com `service_role`; o admin aprovado lê pela tela
-- e pode ajustar as preferências.
-- Reversível: as três tabelas novas saem com `drop table`; a lista de
-- lembretes volta a ser coluna única com outra migration (sem dado a perder
-- enquanto ninguém usou).
-- ════════════════════════════════════════════════════════════════════════

-- ── 1) Lembrete como lista ─────────────────────────────────────────────────
alter table public.assessor_compromissos
  add column if not exists lembretes_minutos integer[];

update public.assessor_compromissos
   set lembretes_minutos = array[lembrete_minutos]
 where lembrete_minutos is not null and lembretes_minutos is null;

alter table public.assessor_compromissos
  add constraint assessor_compromissos_lembretes_validos check (
    lembretes_minutos is null or (
      cardinality(lembretes_minutos) <= 5
      and 5 <= all (lembretes_minutos) and 10080 >= all (lembretes_minutos)));

drop index if exists public.assessor_compromissos_lembrete_pendente;
alter table public.assessor_compromissos
  drop column if exists lembrete_minutos,
  drop column if exists lembrete_resolvido_em,
  drop column if exists lembrete_resultado,
  drop column if exists lembrete_erro;

create index if not exists assessor_compromissos_ativos_por_inicio
  on public.assessor_compromissos (inicio) where cancelado_em is null;

-- ── 2) Preferências por número ─────────────────────────────────────────────
-- `resumo_dias`: 1 = segunda … 7 = domingo (ISO), vale para o resumo do dia e
-- o da noite; o da semana sai sempre na segunda.
create table if not exists public.assessor_preferencias (
  telefone             text primary key
                         references public.assessor_numeros (telefone) on update cascade,
  lembretes_minutos    integer[] check (
                         lembretes_minutos is null or (
                           cardinality(lembretes_minutos) <= 5
                           and 5 <= all (lembretes_minutos) and 10080 >= all (lembretes_minutos))),
  lembrar_agenda_toda  boolean not null default false,
  resumo_dia           time,
  resumo_noite         time,
  resumo_semana        time,
  resumo_dias          smallint[] not null default '{1,2,3,4,5,6,7}'
                         check (resumo_dias <@ '{1,2,3,4,5,6,7}'::smallint[]
                                and cardinality(resumo_dias) between 1 and 7),
  atualizado_em        timestamptz not null default now()
);

-- ── 3) Lembrete escolhido para evento criado direto no Google ──────────────
-- `lembretes_minutos` nulo = voltou para a regra da pessoa (não se apaga a linha).
create table if not exists public.assessor_lembretes_google (
  calendar_id            text not null,
  google_event_id        text not null,
  lembretes_minutos      integer[] check (
                           lembretes_minutos is null or (
                             cardinality(lembretes_minutos) <= 5
                             and 5 <= all (lembretes_minutos) and 10080 >= all (lembretes_minutos))),
  definido_por_telefone  text not null,
  atualizado_em          timestamptz not null default now(),
  primary key (calendar_id, google_event_id)
);

-- ── 4) Avisos automáticos ──────────────────────────────────────────────────
-- chave do lembrete: `<calendar>|<evento>|<início ISO>|<minutos>` — remarcar
-- muda o início, e o horário novo ganha lembrete novo sozinho.
-- chave do resumo: a data local (AAAA-MM-DD) — um por dia, por tipo.
create table if not exists public.assessor_avisos (
  id          uuid primary key default gen_random_uuid(),
  telefone    text not null,
  tipo        text not null check (tipo in ('lembrete', 'resumo_dia', 'resumo_noite', 'resumo_semana')),
  chave       text not null,
  resultado   text check (resultado in ('enviado', 'falhou', 'numero_inativo')),
  erro        text,
  criado_em   timestamptz not null default now(),
  unique (telefone, tipo, chave)
);

-- ── Permissão: as duas metades, RLS em todas ───────────────────────────────
alter table public.assessor_preferencias      enable row level security;
alter table public.assessor_lembretes_google  enable row level security;
alter table public.assessor_avisos            enable row level security;

revoke all on table public.assessor_preferencias      from public, anon, authenticated;
revoke all on table public.assessor_lembretes_google  from public, anon, authenticated;
revoke all on table public.assessor_avisos            from public, anon, authenticated;

grant select, insert, update, delete on table public.assessor_preferencias      to service_role;
grant select, insert, update, delete on table public.assessor_lembretes_google  to service_role;
grant select, insert, update, delete on table public.assessor_avisos            to service_role;

create policy "assessor_preferencias admin" on public.assessor_preferencias
  for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select, insert, update on table public.assessor_preferencias to authenticated;

create policy "assessor_lembretes_google admin le" on public.assessor_lembretes_google
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_lembretes_google to authenticated;

create policy "assessor_avisos admin le" on public.assessor_avisos
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_avisos to authenticated;
