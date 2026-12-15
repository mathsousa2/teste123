alter table public.evo_venda_dump add column if not exists removed boolean;
alter table public.evo_venda_dump add column if not exists removal_date timestamptz;