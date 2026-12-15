-- 0207 · Imóveis da academia viram dado (Gustavo 10/12/2026: «variável no banco de dados da academia ->
-- Imóvel / Imóveis» … «assim o imóvel é cadastrado da página da unidade e já reflete no contas»).
--
-- Até aqui o imóvel só existia como RÓTULO digitado: `extras.label` («ACADEMIA», «ESTACIONAMENTO») no
-- Contas e `legal_contratos.tipo` no Acordo. Agora é uma linha por imóvel, por unidade, e as linhas do
-- Contas (aluguel, IPTU) e os contratos do Acordo apontam para ela.
--
-- Aditiva: `extras.imovel_id` e `legal_contratos.imovel_id` nascem NULOS e o código no ar não os lê.
-- Nada se apaga; imóvel que deixa de ser usado fica com situacao = 'encerrado'.

create table if not exists public.m4_unidade_imoveis (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  nome text not null check (char_length(btrim(nome)) between 2 and 80),
  uso text not null default 'academia' check (uso in ('academia','estacionamento','deposito','outro')),
  -- Endereço próprio só quando é diferente do da unidade (estacionamento do outro lado da rua).
  mesmo_endereco_da_unidade boolean not null default true,
  cep text check (cep is null or cep ~ '^\d{8}$'),
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  area_m2 numeric check (area_m2 is null or area_m2 > 0),
  iptu_sql text,
  proprietario text,
  situacao text not null default 'ativo' check (situacao in ('ativo','encerrado')),
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users(id),
  atualizado_em timestamptz
);
create unique index if not exists m4_unidade_imoveis_nome
  on public.m4_unidade_imoveis (unidade_id, lower(btrim(nome)));
alter table public.m4_unidade_imoveis enable row level security;
-- Sem policy: como as outras tabelas da ficha da unidade (0188), só o servidor lê e escreve, depois de
-- conferir `has_role admin`.

alter table public.extras add column if not exists imovel_id uuid references public.m4_unidade_imoveis(id);
alter table public.legal_contratos add column if not exists imovel_id uuid references public.m4_unidade_imoveis(id);

-- ── Os imóveis que já existem como rótulo ────────────────────────────────────────────────────────────
-- Rio das Pedras: ACADEMIA (aluguel + IPTU no Contas; locação + IPTU no Acordo) e ESTACIONAMENTO
-- (aluguel + IPTU no Contas; locação no Acordo). Aricanduva: ACADEMIA (IPTU no Acordo). Taipas: nada
-- guardado em lugar nenhum → nenhum imóvel criado (sem fonte, não se inventa).
insert into public.m4_unidade_imoveis (unidade_id, nome, uso, mesmo_endereco_da_unidade)
select u.id, x.nome, x.uso, x.mesmo
  from public.m4_unidades u
  join (values
    ('rdp', 'ACADEMIA', 'academia', true),
    ('rdp', 'ESTACIONAMENTO', 'estacionamento', false),
    ('ari', 'ACADEMIA', 'academia', true)
  ) as x(legal, nome, uso, mesmo) on x.legal = u.legal_unit_id
 where not exists (select 1 from public.m4_unidade_imoveis i
                    where i.unidade_id = u.id and lower(i.nome) = lower(x.nome));

-- Contas: liga pelo rótulo (só aluguel e IPTU, só onde ainda não está ligado).
update public.extras e
   set imovel_id = i.id
  from public.m4_unidade_imoveis i
  join public.m4_unidades u on u.id = i.unidade_id
 where e.unit_id = u.legal_unit_id
   and e.kind in ('locacao','iptu')
   and upper(btrim(e.label)) = upper(i.nome)
   and e.imovel_id is null;

-- Acordo: pelo extra ligado quando houver; senão pelo tipo (academia/estacionamento) na mesma unidade.
update public.legal_contratos c
   set imovel_id = e.imovel_id
  from public.extras e
 where c.extra_id = e.id and e.imovel_id is not null and c.imovel_id is null;

update public.legal_contratos c
   set imovel_id = i.id
  from public.m4_unidade_imoveis i
 where c.imovel_id is null
   and c.subcategoria like 'imovel_%'
   and i.unidade_id = c.unidade_id
   and i.uso = c.tipo;
