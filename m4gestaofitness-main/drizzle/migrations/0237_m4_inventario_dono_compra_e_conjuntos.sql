-- 0237 — Inventário (Gustavo 10–11/12/2026). O dono do inventário é uma UNIDADE ou a EMPRESA (a M4 não é unidade:
-- 0205, «a m4 é empresa e não unidade de academia»). Peça (care_machines) ganha dono M4, fornecedor, compra e campos
-- do tipo; item contado por QUANTIDADE ganha tabela própria (conjuntos) com histórico de contagem dentro da ficha.
-- Aditiva: nada se apaga. As 180 peças de Rio das Pedras só ganham o vínculo com a unidade M4 (via care_unit_id).
alter table public.care_machines alter column unit_id drop not null;
alter table public.care_machines
  add column empresa_id text references public.m4_empresas(id),
  add column m4_unidade_id uuid references public.m4_unidades(id),
  add column fornecedor_id uuid references public.m4_catalogo_marcas(id),
  add column compra_data date,
  add column compra_nota text,
  add column compra_valor numeric(12,2) check (compra_valor is null or compra_valor >= 0),
  add column atributos jsonb not null default '{}' check (jsonb_typeof(atributos) = 'object');
update public.care_machines m set m4_unidade_id = u.id, empresa_id = u.empresa_id
  from public.m4_unidades u where u.care_unit_id = m.unit_id;
alter table public.care_machines add constraint care_machines_tem_dono check (unit_id is not null or empresa_id is not null);
create index care_machines_m4_unidade on public.care_machines (m4_unidade_id) where m4_unidade_id is not null;

create table public.m4_inventario_conjuntos (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.m4_empresas(id),
  unidade_id uuid references public.m4_unidades(id),          -- null = inventário da própria empresa
  product_id uuid not null references public.care_products(id),
  area_id uuid references public.m4_unidade_areas(id),
  fornecedor_id uuid references public.m4_catalogo_marcas(id),
  medida text not null default 'pecas' check (medida in ('pecas', 'pares', 'm2', 'kits')),
  quantidades jsonb not null default '{}' check (jsonb_typeof(quantidades) = 'object'), -- variação → quantidade ('' = sem variação)
  compra_data date,
  compra_nota text,
  compra_valor numeric(12,2) check (compra_valor is null or compra_valor >= 0),
  observacao text,
  ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index m4_inventario_conjuntos_dono on public.m4_inventario_conjuntos (empresa_id, unidade_id) where ativo;

create table public.m4_inventario_contagens (
  id uuid primary key default gen_random_uuid(),
  conjunto_id uuid not null references public.m4_inventario_conjuntos(id),
  contado_em timestamptz not null default now(),
  contado_por uuid,
  anterior jsonb not null check (jsonb_typeof(anterior) = 'object'),
  contado jsonb not null check (jsonb_typeof(contado) = 'object'),
  bate boolean not null,
  apontamento_id uuid references public.m4_apontamentos(id)
);
create index m4_inventario_contagens_conjunto on public.m4_inventario_contagens (conjunto_id, contado_em desc);

alter table public.m4_inventario_conjuntos enable row level security;
alter table public.m4_inventario_contagens enable row level security;
create policy m4_inventario_conjuntos_ler on public.m4_inventario_conjuntos for select using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_inventario_contagens_ler on public.m4_inventario_contagens for select using (has_role(auth.uid(), 'admin'::app_role));
