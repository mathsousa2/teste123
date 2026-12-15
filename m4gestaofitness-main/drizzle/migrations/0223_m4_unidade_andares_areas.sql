-- 0223 — Andares e áreas da unidade viram DADO (Gustavo 11/12: «adiciona … "Áreas" … também é interessante ter um
-- campo para quantos andares a academia tem e qual divisão de áreas por andar … todas informações em campos para o
-- banco da unidade; depois podemos cruzar o andar com a área com o inventário para direcionar melhor o inventário /
-- manutenção»).
-- 1. m4_area_tipos: catálogo dos tipos de área. `padrao` = entra no «começar pelo padrão» (Entrada/Recepção,
--    Musculação, Cardio, Copa, Vestiário feminino, Vestiário masculino — a lista dele). `varias` = pode haver mais de
--    uma no mesmo andar, cada uma com nome (Sala de aulas: «Sala de pilates», «Sala de bike»; na Gaviões costuma ser
--    «Sala fitness» = `nome_sugerido`).
-- 2. m4_unidade_andares: um andar por nível (-1 = 1º subsolo, 0 = térreo, 1 = 1º andar…). Quantos andares = quantos
--    ativos; «térreo + subsolo» sai daqui. Nome opcional (ex.: «Mezanino»).
-- 3. m4_unidade_areas: cada área num andar, com tipo e nome opcional.
-- Nada se apaga: andar e área que saem ficam ativo/ativa = false. Leitura e escrita só de quem administra (RLS
-- só-admin, escrita pela chave do servidor depois de has_role admin — o mesmo da 0188/0197).
-- Sem carga de unidade: nenhuma academia ganha andar nem área sem alguém cadastrar (não inventar).
-- Reversível: três tabelas novas, nada existente é tocado.

create table public.m4_area_tipos (
  slug text primary key check (slug ~ '^[a-z0-9_]+$'),
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  padrao boolean not null default false,
  varias boolean not null default false,
  nome_sugerido text check (nome_sugerido is null or char_length(btrim(nome_sugerido)) between 1 and 60),
  ordem smallint not null
);
comment on table public.m4_area_tipos is 'Tipos de área de uma unidade. padrao = entra no «começar pelo padrão»; varias = pode haver mais de uma no mesmo andar (cada uma com nome).';

insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem) values
  ('entrada_recepcao',    'Entrada / Recepção',   true,  false, null,           10),
  ('musculacao',          'Musculação',           true,  false, null,           20),
  ('cardio',              'Cardio',               true,  false, null,           30),
  ('sala_aulas',          'Sala de aulas',        false, true,  'Sala fitness', 40),
  ('copa',                'Copa',                 true,  false, null,           50),
  ('vestiario_feminino',  'Vestiário feminino',   true,  false, null,           60),
  ('vestiario_masculino', 'Vestiário masculino',  true,  false, null,           70),
  ('banheiro_feminino',   'Banheiro feminino',    false, false, null,           80),
  ('banheiro_masculino',  'Banheiro masculino',   false, false, null,           90),
  ('banheiro_misto',      'Banheiro único misto', false, false, null,          100),
  ('banheiro_pne',        'Banheiro PNE',         false, false, null,          110),
  ('dml',                 'DML (depósito de material de limpeza)', false, false, null, 120),
  ('elevador',            'Elevador',             false, false, null,          130);

create table public.m4_unidade_andares (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  nivel smallint not null check (nivel between -5 and 30),
  nome text check (nome is null or char_length(btrim(nome)) between 1 and 40),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_em timestamptz not null default now()
);
comment on table public.m4_unidade_andares is 'Andares da unidade. nivel: -1 = 1º subsolo, 0 = térreo, 1 = 1º andar. Nome opcional (Mezanino). Sai = ativo false.';
create unique index m4_unidade_andares_um_por_nivel on public.m4_unidade_andares (unidade_id, nivel) where ativo;

create table public.m4_unidade_areas (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  andar_id uuid not null references public.m4_unidade_andares(id),
  tipo text not null references public.m4_area_tipos(slug),
  nome text check (nome is null or char_length(btrim(nome)) between 1 and 60),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_em timestamptz not null default now()
);
comment on table public.m4_unidade_areas is 'Área da unidade num andar (tipo de m4_area_tipos + nome opcional). Base para ligar inventário e manutenção ao lugar. Sai = ativa false.';
create index m4_unidade_areas_unidade on public.m4_unidade_areas (unidade_id) where ativa;
create index m4_unidade_areas_andar on public.m4_unidade_areas (andar_id) where ativa;

alter table public.m4_area_tipos enable row level security;
alter table public.m4_unidade_andares enable row level security;
alter table public.m4_unidade_areas enable row level security;
create policy m4_area_tipos_ler on public.m4_area_tipos for select using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_unidade_andares_ler on public.m4_unidade_andares for select using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_unidade_areas_ler on public.m4_unidade_areas for select using (has_role(auth.uid(), 'admin'::app_role));
