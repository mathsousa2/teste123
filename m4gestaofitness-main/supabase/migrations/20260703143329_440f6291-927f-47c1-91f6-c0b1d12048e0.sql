
create table if not exists public.evo_credentials (
  unit_id text primary key references public.units(id) on delete cascade,
  dns text not null,
  secret_key text not null,
  evo_branch_id int,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

grant select, insert, update, delete on public.evo_credentials to authenticated;
grant all on public.evo_credentials to service_role;

alter table public.evo_credentials enable row level security;

create policy "evo_cred admin read" on public.evo_credentials
  for select to authenticated
  using (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'));

create policy "evo_cred admin write" on public.evo_credentials
  for all to authenticated
  using (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'))
  with check (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'));
