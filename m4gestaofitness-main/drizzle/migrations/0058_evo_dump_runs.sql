-- ════════════════════════════════════════════════════════════════════════
-- 0058 — `evo_dump_runs`: cada varredura do EVO diz se o mês ficou INTEIRO.
--
-- Medido em 15/09/2026 (registro 2026-09-15_1504): os runs do importador
-- truncavam antes do fim do mês — RDP março parou em 18/03, abril em 28/04,
-- maio em 27/05; ARI e TAI março em 26/03 — e nada dizia que o dump estava
-- pela metade. A varredura (`scanReceivables`) devolve `partial` + `nextSkip`
-- e a tela tem o botão «continuar», mas quem lia o dump (a prévia, o DRE) não
-- sabia se o mês estava completo. «Em branco não é zero» (§3): um mês parcial
-- tem de aparecer como parcial, não como um número.
--
-- Uma linha por (unidade, ano, mês, campo da varredura). `complete = false`
-- enquanto a varredura não chegou ao fim; `next_skip` é onde retomar.
-- `campo` = 'competenceDate' desde a leva 2a (regime A); os dumps antigos por
-- 'receivingDate' NÃO têm linha aqui — e é assim que se sabe que são antigos.
--
-- Permissão (banco.md 4.1): a tabela nasce alcançável por `anon` e
-- `authenticated` pelos DEFAULT PRIVILEGES; revogar as DUAS metades, RLS
-- sempre, e a mesma policy de admin de `evo_deposit_dump`.
-- Reversível: `drop table` (só metadados de varredura; o dump não depende dela).
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.evo_dump_runs (
  id           uuid primary key default gen_random_uuid(),
  unit_id      text not null,
  year         integer not null,
  month        integer not null check (month between 0 and 11),
  campo        text not null,
  complete     boolean not null default false,
  next_skip    integer,
  items        integer not null default 0,
  requests     integer not null default 0,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  updated_by   uuid,
  unique (unit_id, year, month, campo)
);

alter table public.evo_dump_runs enable row level security;

revoke all on table public.evo_dump_runs from public, anon, authenticated;
grant select, insert, update, delete on table public.evo_dump_runs to service_role;

-- a mesma régua de `evo_deposit_dump`: admin aprovado, tudo; ninguém mais.
create policy "evo_dump_runs admin" on public.evo_dump_runs
  for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select, insert, update, delete on table public.evo_dump_runs to authenticated;
