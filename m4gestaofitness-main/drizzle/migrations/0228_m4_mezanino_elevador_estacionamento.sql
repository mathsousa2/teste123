-- 0228 — Mezanino, elevadores/plataformas, estacionamento e área externa (Gustavo 11/12, mockup tela-teste-mezanino,
-- «pode construir na tela real»).
-- 1. m4_area_tipos ganha quatro marcas, todas DADO (nada de if por tipo na tela):
--    ativo (false = sai do «Acrescentar área»; o tipo continua para ler o que já existe) — «elevador» sai: elevador
--    agora é do PRÉDIO (tabela própria, item 4). Medido antes: nenhuma área usa o tipo elevador.
--    so_terreo (só entra no Térreo, fora de mezanino), tem_vagas, tem_cobertura.
--    Tipos novos: Estacionamento (garagem interna, qualquer andar, vagas), Estacionamento externo (só Térreo = nível da
--    rua, vagas + cobertura; Gustavo: «quando for estacionamento externo deixe apenas para adicionar no térreo»),
--    Área externa (terraço, quintal; cobertura). Os três repetem e são numerados como sala/depósito.
-- 2. m4_unidade_areas ganha mezanino_id (área dentro de um mezanino; andar_id continua o do mezanino), cobertura e
--    as vagas (carro total, das quais PNE e idoso, moto, bicicleta).
-- 3. m4_unidade_mezaninos: nível do andar, numerado por unidade (nunca reaproveita), nome opcional e «fica sobre»
--    = lista de TIPOS de área (Gustavo: «toda» = qualquer tipo do catálogo, vários).
-- 4. m4_unidade_elevadores: elevador ou plataforma elevatória (PNE), interno/externo, do nível X ao Y, andares onde
--    NÃO para, nome opcional; numerado por unidade e tipo.
-- Nada se apaga (ativo/ativa = false). RLS só-admin para ler; escrita pela chave do servidor depois de has_role
-- admin (o mesmo da 0223). Sem carga de unidade. Reversível: colunas e tabelas novas; o único dado mudado é
-- m4_area_tipos.ativo do elevador (voltar = true).

alter table public.m4_area_tipos
  add column ativo boolean not null default true,
  add column so_terreo boolean not null default false,
  add column tem_vagas boolean not null default false,
  add column tem_cobertura boolean not null default false;
comment on column public.m4_area_tipos.ativo is 'false = não aparece em «Acrescentar área» (continua para ler áreas antigas).';
comment on column public.m4_area_tipos.so_terreo is 'Só pode ficar no Térreo (nível 0), fora de mezanino. Ex.: estacionamento externo.';

update public.m4_area_tipos set ativo = false where slug = 'elevador';

insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel, so_terreo, tem_vagas, tem_cobertura) values
  ('area_externa',           'Área externa',           false, true, 'Terraço', 128, 'Área externa',           null, false, false, true),
  ('estacionamento',         'Estacionamento',         false, true, null,      140, 'Estacionamento',         null, false, true,  false),
  ('estacionamento_externo', 'Estacionamento externo', false, true, null,      145, 'Estacionamento externo', null, true,  true,  true);

create table public.m4_unidade_mezaninos (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  andar_id uuid not null references public.m4_unidade_andares(id),
  numero smallint not null check (numero between 1 and 99),
  nome text check (nome is null or char_length(btrim(nome)) between 1 and 40),
  sobre text[] not null default '{}',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_em timestamptz not null default now()
);
comment on table public.m4_unidade_mezaninos is 'Mezanino: nível dentro de um andar, com áreas próprias (m4_unidade_areas.mezanino_id). sobre = slugs de m4_area_tipos que ficam embaixo. Não conta como andar. Sai = ativo false.';
create unique index m4_unidade_mezaninos_numero on public.m4_unidade_mezaninos (unidade_id, numero);
create index m4_unidade_mezaninos_andar on public.m4_unidade_mezaninos (andar_id) where ativo;

alter table public.m4_unidade_areas
  add column mezanino_id uuid references public.m4_unidade_mezaninos(id),
  add column cobertura text check (cobertura in ('descoberta', 'coberta', 'parcial')),
  add column vagas_carro smallint check (vagas_carro between 0 and 9999),
  add column vagas_pne smallint check (vagas_pne between 0 and 9999),
  add column vagas_idoso smallint check (vagas_idoso between 0 and 9999),
  add column vagas_moto smallint check (vagas_moto between 0 and 9999),
  add column vagas_bicicleta smallint check (vagas_bicicleta between 0 and 9999);
alter table public.m4_unidade_areas add constraint m4_unidade_areas_vagas_especiais
  check (coalesce(vagas_pne, 0) + coalesce(vagas_idoso, 0) <= coalesce(vagas_carro, 9999));
create index m4_unidade_areas_mezanino on public.m4_unidade_areas (mezanino_id) where ativa and mezanino_id is not null;

create table public.m4_unidade_elevadores (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  tipo text not null check (tipo in ('elevador', 'plataforma')),
  numero smallint not null check (numero between 1 and 99),
  lado text not null check (lado in ('interno', 'externo')),
  nivel_de smallint not null check (nivel_de between -5 and 30),
  nivel_ate smallint not null check (nivel_ate between -5 and 30),
  sem_parada smallint[] not null default '{}',
  nome text check (nome is null or char_length(btrim(nome)) between 1 and 40),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_em timestamptz not null default now(),
  check (nivel_de < nivel_ate)
);
comment on table public.m4_unidade_elevadores is 'Elevador ou plataforma elevatória (PNE) do prédio: do nivel_de ao nivel_ate; sem_parada = níveis onde não para. Numerado por unidade e tipo. Sai = ativo false.';
create unique index m4_unidade_elevadores_numero on public.m4_unidade_elevadores (unidade_id, tipo, numero);

alter table public.m4_unidade_mezaninos enable row level security;
alter table public.m4_unidade_elevadores enable row level security;
create policy m4_unidade_mezaninos_ler on public.m4_unidade_mezaninos for select using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_unidade_elevadores_ler on public.m4_unidade_elevadores for select using (has_role(auth.uid(), 'admin'::app_role));
