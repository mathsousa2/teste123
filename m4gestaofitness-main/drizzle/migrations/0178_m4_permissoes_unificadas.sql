-- 0178 — M4: permissões unificadas, camada 1 (SÓ ACRESCENTA). 09/12/2026.
--
-- Pedido do Gustavo (08–09/12): os papéis viviam em TRÊS listas (app_role/Contas, care_role/Zelo,
-- legal_role/Acordo) com os mesmos nomes repetidos. Decisões dele:
--   · lista ÚNICA de cargos; um cargo por pessoa em cada empresa, + módulos marcados, + unidades;
--   · os três gerentes (manager, gerente_unidade, gerente) viram UM: Gerente de unidade;
--   · «líder» do Zelo deixa de existir; manutenção = Gerente › Técnico de equipamentos › Auxiliar;
--   · a própria M4 é empresa gerida pela plataforma (Contas, Equipe, Insumo, Acordo; Zelo não agora);
--   · VÍNCULO (quem contrata) ≠ ATUAÇÃO (onde trabalha): gerente geral e manutenção são contratados
--     pela M4 e atuam nas academias.
--
-- Esta migration NÃO troca nenhuma regra de acesso: has_role, care_* e legal_* continuam lendo as
-- tabelas antigas. A troca é a camada 2, só depois do código no main («pode publicar»).
-- Admin NÃO é cargo: é chave da pessoa (administra a plataforma), como `adminM4` em pessoas.ts.
--
-- Reversível: drop table m4_atuacao_unidades, m4_atuacao_modulos, m4_atuacoes, m4_vinculos,
--   m4_admins, m4_unidades, m4_cargos, m4_empresas cascade;  (nada fora delas aponta para elas)
set search_path = public, extensions;

-- ── Empresas ────────────────────────────────────────────────────────────────────────────────
create table public.m4_empresas (
  id         text primary key check (id ~ '^[a-z0-9_]+$'),
  nome       text not null,
  -- 'plataforma' = a própria M4; 'academia' = cliente atendido.
  tipo       text not null check (tipo in ('plataforma', 'academia')),
  -- Módulos que a EMPRESA usa. Atuação só pode marcar módulo que esteja aqui.
  modulos    text[] not null default '{}'
             check (modulos <@ array['finance','care','legal','human','supply']::text[]),
  criado_em  timestamptz not null default now()
);

-- ── Unidades (uma lista só; liga os dois códigos antigos) ───────────────────────────────────
create table public.m4_unidades (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    text not null references public.m4_empresas(id),
  nome          text not null,
  -- Ponte para as tabelas antigas: Zelo usa uuid (care_units), Acordo usa código (units).
  care_unit_id  uuid unique references public.care_units(id),
  legal_unit_id text unique references public.units(id),
  criado_em     timestamptz not null default now(),
  unique (empresa_id, nome)
);

-- ── Cargos (catálogo único) ─────────────────────────────────────────────────────────────────
create table public.m4_cargos (
  key        text primary key check (key ~ '^[a-z_]+$'),
  nome       text not null unique,
  -- 'empresa' = vale na empresa toda; 'unidade' = exige unidades marcadas.
  escopo     text not null check (escopo in ('empresa', 'unidade')),
  -- Só leitura em todo módulo (sócio investidor, só leitura).
  so_leitura boolean not null default false,
  -- Cadeia de comando: quem está acima. Usada para «quem pode conceder este cargo».
  superior   text references public.m4_cargos(key),
  -- Em quais módulos este cargo faz sentido. Vazio = qualquer módulo da empresa.
  modulos    text[] not null default '{}'
             check (modulos <@ array['finance','care','legal','human','supply']::text[]),
  ordem      int not null
);

-- ── Administradores da plataforma (chave da pessoa, não cargo) ──────────────────────────────
create table public.m4_admins (
  user_id   uuid primary key references public.profiles(id) on delete cascade,
  desde     timestamptz not null default now()
);

-- ── Vínculo: quem CONTRATA a pessoa ─────────────────────────────────────────────────────────
create table public.m4_vinculos (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  empresa_id  text not null references public.m4_empresas(id),
  desde       date,
  ate         date,
  check (ate is null or desde is null or ate >= desde)
);

-- ── Atuação: ONDE a pessoa trabalha e com que cargo (uma por pessoa × empresa) ──────────────
create table public.m4_atuacoes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  empresa_id  text not null references public.m4_empresas(id),
  cargo       text not null references public.m4_cargos(key),
  criado_em   timestamptz not null default now(),
  criado_por  uuid references public.profiles(id),
  unique (user_id, empresa_id)
);

create table public.m4_atuacao_modulos (
  atuacao_id  uuid not null references public.m4_atuacoes(id) on delete cascade,
  modulo      text not null check (modulo in ('finance','care','legal','human','supply')),
  primary key (atuacao_id, modulo)
);

create table public.m4_atuacao_unidades (
  atuacao_id  uuid not null references public.m4_atuacoes(id) on delete cascade,
  unidade_id  uuid not null references public.m4_unidades(id),
  primary key (atuacao_id, unidade_id)
);

create index m4_atuacoes_user on public.m4_atuacoes(user_id);
create index m4_atuacao_unidades_unidade on public.m4_atuacao_unidades(unidade_id);

-- ── RLS: leitura da própria linha ou por admin; escrita só por função (camada 2) ────────────
alter table public.m4_empresas          enable row level security;
alter table public.m4_unidades          enable row level security;
alter table public.m4_cargos            enable row level security;
alter table public.m4_admins            enable row level security;
alter table public.m4_vinculos          enable row level security;
alter table public.m4_atuacoes          enable row level security;
alter table public.m4_atuacao_modulos   enable row level security;
alter table public.m4_atuacao_unidades  enable row level security;

-- Catálogos: qualquer conta aprovada lê (nomes de empresa, unidade e cargo).
create policy m4_empresas_ler on public.m4_empresas for select to authenticated using (is_approved(auth.uid()));
create policy m4_unidades_ler on public.m4_unidades for select to authenticated using (is_approved(auth.uid()));
create policy m4_cargos_ler   on public.m4_cargos   for select to authenticated using (is_approved(auth.uid()));

-- Dados de pessoa: a própria pessoa, ou admin (hoje: has_role admin; na camada 2, m4_admins).
create policy m4_admins_ler on public.m4_admins for select to authenticated
  using (user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role));
create policy m4_vinculos_ler on public.m4_vinculos for select to authenticated
  using (user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role));
create policy m4_atuacoes_ler on public.m4_atuacoes for select to authenticated
  using (user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role));
create policy m4_atuacao_modulos_ler on public.m4_atuacao_modulos for select to authenticated
  using (exists (select 1 from public.m4_atuacoes a where a.id = atuacao_id
                  and (a.user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role))));
create policy m4_atuacao_unidades_ler on public.m4_atuacao_unidades for select to authenticated
  using (exists (select 1 from public.m4_atuacoes a where a.id = atuacao_id
                  and (a.user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role))));

-- ALTER DEFAULT PRIVILEGES dá tudo a anon/authenticated: tira escrita e anon (as duas metades).
revoke all on public.m4_empresas, public.m4_unidades, public.m4_cargos, public.m4_admins,
  public.m4_vinculos, public.m4_atuacoes, public.m4_atuacao_modulos, public.m4_atuacao_unidades
  from public, anon, authenticated;
grant select on public.m4_empresas, public.m4_unidades, public.m4_cargos, public.m4_admins,
  public.m4_vinculos, public.m4_atuacoes, public.m4_atuacao_modulos, public.m4_atuacao_unidades
  to authenticated;
grant all on public.m4_empresas, public.m4_unidades, public.m4_cargos, public.m4_admins,
  public.m4_vinculos, public.m4_atuacoes, public.m4_atuacao_modulos, public.m4_atuacao_unidades
  to service_role;

-- ── Dados iniciais ──────────────────────────────────────────────────────────────────────────
insert into public.m4_empresas (id, nome, tipo, modulos) values
  ('m4',      'M4 Gestão Fitness', 'plataforma', array['finance','human','supply','legal']),
  ('gavioes', 'Gaviões',           'academia',   array['finance','care','legal']);

-- Unidades da Gaviões: casadas pelo nome entre care_units e units (medido 09/12: 3 × 3, 1-1).
insert into public.m4_unidades (empresa_id, nome, care_unit_id, legal_unit_id)
select 'gavioes', u.name, c.id, u.id
  from public.units u
  left join public.care_units c on lower(c.name) = lower(u.name);
insert into public.m4_unidades (empresa_id, nome) values ('m4', 'Sede');

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem) values
  ('diretor',             'Diretor',                               'empresa', false, null,                 '{}', 10),
  ('socio_investidor',    'Sócio investidor',                      'empresa', true,  'diretor',            '{}', 20),
  ('gerente_geral',       'Gerente geral',                         'empresa', false, 'diretor',            '{}', 30),
  ('gerente_unidade',     'Gerente de unidade',                    'unidade', false, 'gerente_geral',      '{}', 40),
  ('gerente_manutencao',  'Gerente de manutenção',                 'empresa', false, 'gerente_geral',      array['care'], 50),
  ('tecnico_manutencao',  'Técnico de manutenção de equipamentos', 'unidade', false, 'gerente_manutencao', array['care'], 60),
  ('auxiliar_manutencao', 'Auxiliar de manutenção',                'unidade', false, 'tecnico_manutencao', array['care'], 70),
  ('professor',           'Professor',                             'unidade', false, 'gerente_unidade',    array['care'], 80),
  ('estagiario',          'Estagiário',                            'unidade', false, 'professor',          array['care'], 90),
  ('advogado',            'Advogado',                              'empresa', false, 'diretor',            array['legal'], 100),
  ('leitura',             'Só leitura',                            'empresa', true,  'diretor',            '{}', 110);

-- Admins: quem tem app_role admin hoje.
insert into public.m4_admins (user_id)
select distinct user_id from public.user_roles where role = 'admin'::app_role;

-- Atuações na Gaviões a partir das três tabelas antigas. Um cargo por pessoa: vale o mais alto.
-- (medido 09/12: só uma pessoa tem papel; nenhum convite parado no Zelo/Acordo)
with antigos as (
  select user_id, 'finance' modulo, case role::text
           when 'diretor' then 'diretor' when 'socio_investidor' then 'socio_investidor'
           when 'manager' then 'gerente_unidade' when 'viewer' then 'leitura' end cargo,
         null::uuid unidade
    from public.user_roles where role::text <> 'admin'
  union all
  select r.user_id, 'care', case r.role::text
           when 'gerente_geral' then 'gerente_geral' when 'gerente_unidade' then 'gerente_unidade'
           when 'tecnico' then 'tecnico_manutencao' when 'professor' then 'professor'
           when 'estagiario' then 'estagiario' end,       -- 'lider' não existe mais (Gustavo, 09/12)
         mu.id
    from public.care_user_roles r left join public.m4_unidades mu on mu.care_unit_id = r.unit_id
  union all
  select r.user_id, 'legal', case r.role::text
           when 'diretor' then 'diretor' when 'gerente_geral' then 'gerente_geral'
           when 'gerente' then 'gerente_unidade' when 'advogado' then 'advogado'
           when 'socio_investidor' then 'socio_investidor'
           when 'admin' then 'diretor' end,                -- admin do Acordo: chave m4_admins + diretor
         mu.id
    from public.legal_user_roles r left join public.m4_unidades mu on mu.legal_unit_id = r.unit_id
), validos as (
  select a.*, c.ordem from antigos a join public.m4_cargos c on c.key = a.cargo
), cargo_da_pessoa as (
  select distinct on (user_id) user_id, cargo from validos order by user_id, ordem
), ins as (
  insert into public.m4_atuacoes (user_id, empresa_id, cargo)
  select user_id, 'gavioes', cargo from cargo_da_pessoa
  returning id, user_id
), mods as (
  insert into public.m4_atuacao_modulos (atuacao_id, modulo)
  select distinct ins.id, v.modulo from ins join validos v using (user_id)
  returning 1
)
insert into public.m4_atuacao_unidades (atuacao_id, unidade_id)
select distinct ins.id, v.unidade from ins join validos v using (user_id) where v.unidade is not null;
