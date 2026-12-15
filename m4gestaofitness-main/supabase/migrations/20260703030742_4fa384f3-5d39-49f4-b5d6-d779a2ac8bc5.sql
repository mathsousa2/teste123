
create table if not exists public.row_order (
  group_id text not null,
  row_id text not null,
  sort_order int not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (group_id, row_id)
);

grant select on public.row_order to authenticated;
grant all on public.row_order to service_role;

alter table public.row_order enable row level security;

create policy "row_order read" on public.row_order for select
  using (public.is_approved(auth.uid()));

create policy "row_order write" on public.row_order for all
  using (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'))
  with check (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'));
