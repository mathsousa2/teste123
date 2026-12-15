alter table public.custom_rows
  add column if not exists source_extra_id uuid,
  add column if not exists anchor_row_id text,
  add column if not exists active_until_year int,
  add column if not exists active_until_month int;

create index if not exists custom_rows_source_extra_id_idx on public.custom_rows(source_extra_id);