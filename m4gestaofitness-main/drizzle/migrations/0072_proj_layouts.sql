-- M4 Layout (18/10/2026): layouts de máquinas dos projetos (/projetos/merces), salvos no banco.
-- Quem lê: qualquer usuário logado do M4. Quem grava: o autor, enquanto não aprovado. Quem aprova
-- (status 'aprovado') e mexe no aprovado: só admin — a mesma ideia do mapa do Care (gestão grava
-- direto, os outros propõem). Sem acesso para anon.
create table if not exists public.proj_layouts (
  id uuid primary key default gen_random_uuid(),
  projeto text not null,
  versao text not null,
  nome text not null,
  itens jsonb not null default '[]'::jsonb,
  status text not null default 'rascunho' check (status in ('rascunho', 'proposta', 'aprovado')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  aprovado_por uuid references auth.users (id) on delete set null,
  aprovado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists proj_layouts_projeto_versao on public.proj_layouts (projeto, versao, updated_at desc);

alter table public.proj_layouts enable row level security;
revoke all on table public.proj_layouts from anon;

create policy proj_layouts_select on public.proj_layouts
  for select to authenticated using (true);
create policy proj_layouts_insert on public.proj_layouts
  for insert to authenticated
  with check (created_by = auth.uid() and (status <> 'aprovado' or public.has_role(auth.uid(), 'admin')));
create policy proj_layouts_update on public.proj_layouts
  for update to authenticated
  using ((created_by = auth.uid() and status <> 'aprovado') or public.has_role(auth.uid(), 'admin'))
  with check (status <> 'aprovado' or public.has_role(auth.uid(), 'admin'));
create policy proj_layouts_delete on public.proj_layouts
  for delete to authenticated
  using ((created_by = auth.uid() and status <> 'aprovado') or public.has_role(auth.uid(), 'admin'));
