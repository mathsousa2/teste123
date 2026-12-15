-- 0232 — Cópia das plantas do Zelo ANTES de gravar o desenho restaurado (Gustavo 11/12: «sim, grava e segue pra
-- aricanduva»). Tabela de guarda, só RLS (ninguém lê pelo navegador). Volta: copiar data de volta por id.
create table public.backup_care_floorplans_20261211 as
  select f.*, now() as copiado_em from public.care_floorplans f;
alter table public.backup_care_floorplans_20261211 enable row level security;
