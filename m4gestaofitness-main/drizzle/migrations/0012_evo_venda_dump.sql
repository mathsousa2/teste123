create table public.evo_venda_dump (
  id bigint generated always as identity primary key,
  unit_id text not null,
  id_sale bigint not null,
  id_branch integer,
  sale_date timestamptz,
  id_member bigint,
  member_name text,
  id_employee_sale integer,
  name_employee_sale text,
  id_commissioned_employee integer,
  name_commissioned_employee text,
  total_value numeric,
  receivable_ids bigint[],
  raw jsonb,
  dumped_at timestamptz not null default now(),
  unique (unit_id, id_sale)
);

create table public.evo_venda_item_dump (
  id bigint generated always as identity primary key,
  unit_id text not null,
  id_sale bigint not null,
  seq integer not null,
  description text,
  item text,
  item_value numeric,
  sale_value numeric,
  quantity numeric,
  discount numeric,
  corporate_discount numeric,
  voucher text,
  tax numeric,
  id_membership integer,
  id_member_membership integer,
  id_service integer,
  id_product integer,
  accounting_code text,
  value_next_month numeric,
  raw jsonb,
  dumped_at timestamptz not null default now(),
  unique (unit_id, id_sale, seq)
);

create index evo_venda_dump_unit_data_idx on public.evo_venda_dump (unit_id, sale_date);
create index evo_venda_item_dump_unit_sale_idx on public.evo_venda_item_dump (unit_id, id_sale);
create index evo_venda_item_dump_membership_idx on public.evo_venda_item_dump (id_membership);

grant select, insert, update, delete on public.evo_venda_dump to authenticated;
grant all on public.evo_venda_dump to service_role;
grant select, insert, update, delete on public.evo_venda_item_dump to authenticated;
grant all on public.evo_venda_item_dump to service_role;

alter table public.evo_venda_dump enable row level security;
alter table public.evo_venda_item_dump enable row level security;

create policy "evo_venda_dump admin" on public.evo_venda_dump for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));

create policy "evo_venda_item_dump admin" on public.evo_venda_item_dump for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));