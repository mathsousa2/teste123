create table public.evo_plano_dump (
  id bigint generated always as identity primary key,
  unit_id text not null,
  id_membership integer not null,
  id_branch integer,
  nome text,
  display_name text,
  tipo text,
  duracao_tipo text,
  duracao integer,
  valor numeric,
  max_parcelas integer,
  descricao text,
  tipo_periodo_promocional text,
  valor_periodo_promocional numeric,
  meses_periodo_promocional integer,
  dias_periodo_promocional integer,
  parcelas_periodo_promocional integer,
  periodo_minimo integer,
  inativo boolean,
  update_date timestamptz,
  hash_versao text not null,
  raw jsonb,
  primeiro_visto_em timestamptz not null default now(),
  ultimo_visto_em timestamptz not null default now(),
  unique (unit_id, id_membership, hash_versao)
);

create index evo_plano_dump_unit_membership_idx on public.evo_plano_dump (unit_id, id_membership);
create index evo_plano_dump_unit_inativo_idx on public.evo_plano_dump (unit_id, inativo);

grant select, insert, update, delete on public.evo_plano_dump to authenticated;
grant all on public.evo_plano_dump to service_role;

alter table public.evo_plano_dump enable row level security;

create policy "evo_plano_dump admin" on public.evo_plano_dump for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));