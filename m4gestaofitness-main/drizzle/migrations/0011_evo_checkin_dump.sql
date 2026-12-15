-- Coletor de check-ins de agregador (Wellhub / TotalPass) do EVO.
-- ATENCAO DE MODELAGEM: `unit_id` e a CHAVE que leu, nao a unidade onde o
-- check-in aconteceu. Quem diz onde o check-in aconteceu e `checkin_branch_id`.
create table if not exists public.evo_checkin_dump (
  id                 bigint generated always as identity primary key,
  unit_id            text not null,        -- a CHAVE que leu, nao a unidade do check-in
  id_member          bigint,
  id_prospect        bigint,
  member_name        text,
  origin_branch_id   integer,
  origin_branch_name text,
  checkin_branch_id  integer,              -- onde o check-in aconteceu
  checkin_date       timestamptz,
  checkin_time       text,
  status             text,
  product            text,
  token_used         text,
  aggregator         text,
  hash_dedupe        text not null,
  raw                jsonb,
  dumped_at          timestamptz not null default now()
);

create unique index if not exists evo_checkin_dump_unit_id_hash_dedupe_key
  on public.evo_checkin_dump (unit_id, hash_dedupe);

create index if not exists evo_checkin_dump_unit_data_idx
  on public.evo_checkin_dump (unit_id, checkin_date);

create index if not exists evo_checkin_dump_agregador_data_idx
  on public.evo_checkin_dump (aggregator, checkin_date);

grant select, insert, update, delete on public.evo_checkin_dump to authenticated;
grant all on public.evo_checkin_dump to service_role;

alter table public.evo_checkin_dump enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'evo_checkin_dump'
       and policyname = 'admin manages evo_checkin_dump'
  ) then
    create policy "admin manages evo_checkin_dump"
      on public.evo_checkin_dump
      for all
      using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
      with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
  end if;
end $$;
