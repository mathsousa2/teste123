-- 0188 · Unidades e Marcas no cadastro da M4 (Configurações › Unidades / Marcas).
--
-- Decisão do Gustavo (09/12/2026): a unidade é a FILIAL cadastrada em /m4 › Unidades, com
-- identificação, empresa (CNPJ), endereço, franquia (royalties + fundo, por contrato com
-- histórico), sistema de gestão COM DATA, contas bancárias, agregadores (plano, valor por
-- check-in e teto) e módulos. A MARCA (rede) guarda o padrão da franqueadora — o valor que vale
-- é o do contrato de cada unidade. Mockup: «M4 - Painéis e unidades (padrão M4).html».
--
-- Só acrescenta: nenhuma coluna existente muda, nenhum dado é apagado. As tabelas novas nascem
-- com RLS e só quem administra o M4 lê; a escrita é pelo servidor (service_role), depois de
-- conferir has_role admin.

-- ── Unidade: os campos da ficha ─────────────────────────────────────────────
alter table public.m4_unidades
  add column if not exists slug text,
  add column if not exists modelo text,
  add column if not exists situacao text not null default 'ativa',
  add column if not exists inaugurada_em date,
  add column if not exists cnpj text,
  add column if not exists razao_social text,
  add column if not exists nome_fantasia text,
  add column if not exists inscricao_estadual text,
  add column if not exists inscricao_municipal text,
  add column if not exists regime_tributario text,
  add column if not exists certificado_validade date,
  add column if not exists cep text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf text,
  add column if not exists horario text,
  add column if not exists modulos text[] not null default '{}',
  add column if not exists atualizado_em timestamptz;

alter table public.m4_unidades
  add constraint m4_unidades_modelo_ck check (modelo is null or modelo in ('marca_propria', 'franquia')),
  add constraint m4_unidades_situacao_ck check (situacao in ('em_implantacao', 'ativa', 'encerrada')),
  add constraint m4_unidades_cnpj_ck check (cnpj is null or cnpj ~ '^\d{14}$'),
  add constraint m4_unidades_cep_ck check (cep is null or cep ~ '^\d{8}$'),
  add constraint m4_unidades_uf_ck check (uf is null or uf ~ '^[A-Z]{2}$'),
  add constraint m4_unidades_slug_ck check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

create unique index if not exists m4_unidades_slug_por_empresa on public.m4_unidades (empresa_id, slug) where slug is not null;

-- O endereço é só nome (decisão 09/12): os dados apontam para o id; o slug muda com histórico.
update public.m4_unidades set slug = 'aricanduva', modelo = 'franquia' where id = '6397529e-62bc-4073-99ab-46fd08665317' and slug is null;
update public.m4_unidades set slug = 'riodaspedras', modelo = 'franquia' where id = '8f977e24-04e2-4de9-8eba-17919c6af660' and slug is null;
update public.m4_unidades set slug = 'taipas', modelo = 'franquia' where id = 'eed7d06e-9cf7-4f28-97d3-48a536fc9078' and slug is null;
update public.m4_unidades set slug = 'sede' where id = 'f17d1229-e7cf-47b9-b592-e09d23c8044e' and slug is null;

-- ── Marca (rede): o padrão da franqueadora e o manual ───────────────────────
create table if not exists public.m4_marcas (
  empresa_id text primary key references public.m4_empresas(id),
  cor text check (cor is null or cor ~ '^#[0-9A-Fa-f]{6}$'),
  relacao text not null default 'franqueadora' check (relacao in ('franqueadora', 'propria')),
  razao_social text,
  cnpj text check (cnpj is null or cnpj ~ '^\d{14}$'),
  site text,
  contato text,
  royalties_tipo text check (royalties_tipo is null or royalties_tipo in ('fixo', 'percentual')),
  royalties_valor numeric(12, 2),
  fundo_tipo text check (fundo_tipo is null or fundo_tipo in ('fixo', 'percentual')),
  fundo_valor numeric(12, 2),
  -- «se não me engano» (Gustavo, 09/12): o padrão fica marcado como «a conferir» até ele confirmar.
  padrao_a_conferir boolean not null default true,
  manual_arquivo text,
  slogan text,
  atualizado_em timestamptz
);
alter table public.m4_marcas enable row level security;
create policy m4_marcas_ler on public.m4_marcas for select using (has_role(auth.uid(), 'admin'::app_role));

-- Gaviões: os números que o Gustavo disse de memória (09/12), marcados para conferir.
insert into public.m4_marcas (empresa_id, cor, relacao, royalties_tipo, royalties_valor, fundo_tipo, fundo_valor, padrao_a_conferir, slogan)
values ('gavioes', '#FF0000', 'franqueadora', 'percentual', 5, 'fixo', 2000, true, 'Insistir, persistir e nunca desistir')
on conflict (empresa_id) do nothing;

-- ── Contrato de franquia, por unidade, com histórico (renovar = contrato novo) ──
create table if not exists public.m4_unidade_contratos (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  inicio date,
  ate date,
  royalties_tipo text check (royalties_tipo is null or royalties_tipo in ('fixo', 'percentual')),
  royalties_valor numeric(12, 2),
  royalties_dia smallint check (royalties_dia is null or royalties_dia between 1 and 31),
  fundo_tipo text check (fundo_tipo is null or fundo_tipo in ('fixo', 'percentual')),
  fundo_valor numeric(12, 2),
  fundo_dia smallint check (fundo_dia is null or fundo_dia between 1 and 31),
  reajuste_indice text,
  reajuste_mes smallint check (reajuste_mes is null or reajuste_mes between 1 and 12),
  criado_em timestamptz not null default now(),
  criado_por uuid
);
alter table public.m4_unidade_contratos enable row level security;
create policy m4_unidade_contratos_ler on public.m4_unidade_contratos for select using (has_role(auth.uid(), 'admin'::app_role));

-- ── Sistema de gestão COM DATA: a troca vale a partir de «desde», só naquela unidade ──
create table if not exists public.m4_unidade_sistemas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  sistema text not null,
  desde date,
  filial text,
  criado_em timestamptz not null default now(),
  criado_por uuid
);
alter table public.m4_unidade_sistemas enable row level security;
create policy m4_unidade_sistemas_ler on public.m4_unidade_sistemas for select using (has_role(auth.uid(), 'admin'::app_role));

-- As três da Gaviões usam o EVO hoje (desde: não sabemos — fica em branco, nunca inventado).
insert into public.m4_unidade_sistemas (unidade_id, sistema)
select u.id, 'EVO' from public.m4_unidades u
where u.empresa_id = 'gavioes' and not exists (select 1 from public.m4_unidade_sistemas s where s.unidade_id = u.id);

-- ── Contas bancárias ─────────────────────────────────────────────────────────
create table if not exists public.m4_unidade_contas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  banco_codigo text check (banco_codigo is null or banco_codigo ~ '^\d{3}$'),
  agencia text,
  conta text,
  pix_tipo text check (pix_tipo is null or pix_tipo in ('cnpj', 'email', 'celular', 'aleatoria')),
  pix text,
  uso text,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.m4_unidade_contas enable row level security;
create policy m4_unidade_contas_ler on public.m4_unidade_contas for select using (has_role(auth.uid(), 'admin'::app_role));

-- ── Agregadores: plano, valor por check-in e TETO de check-ins pagos ─────────
create table if not exists public.m4_unidade_agregadores (
  unidade_id uuid not null references public.m4_unidades(id),
  agregador text not null check (agregador in ('wellhub', 'totalpass')),
  ativo boolean not null default false,
  plano text,
  codigo text,
  valor_checkin numeric(10, 2),
  teto_checkins integer check (teto_checkins is null or teto_checkins >= 0),
  atualizado_em timestamptz,
  primary key (unidade_id, agregador)
);
alter table public.m4_unidade_agregadores enable row level security;
create policy m4_unidade_agregadores_ler on public.m4_unidade_agregadores for select using (has_role(auth.uid(), 'admin'::app_role));
