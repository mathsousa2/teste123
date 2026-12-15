-- 0168 · Conectores da Apple no Matheus IV (06/12/2026): Calendário, Contatos e
-- Lembretes do iPhone.
--
-- O M4 NUNCA fala com o iCloud. Quem lê é o app do Matheus IV, no aparelho, com a
-- permissão do iOS, e manda pela porta /api/public/assessor-app só o necessário —
-- estas tabelas são o ESPELHO por pessoa (telefone da lista do Matheus IV):
--   - contatos: nome, telefones e e-mails (nunca foto, endereço ou notas);
--   - eventos: de 7 dias atrás a 60 à frente, dos calendários escolhidos (sem notas);
--   - lembretes: só os em aberto (sem notas).
-- O espelho é trocado inteiro a cada sincronização (lote novo entra, o velho sai) e
-- apagado quando a pessoa desconecta — pedido dela, com «sim» no app.
--
-- assessor_iphone_escritas: a fila do que a pessoa aprovou com «sim» para gravar no
-- iPhone (evento ou lembrete). Quem grava é o app (expo-calendar); sem o app aberto,
-- fica aguardando.
--
-- Também AMPLIA dois CHECKs: as ações de proposta 'iphone_evento' e 'iphone_lembrete'
-- e a chave de permissão 'iphone'. O código no ar continua valendo com as listas novas.
--
-- Segurança: RLS ligado e NENHUMA policy — só o service_role (o servidor da porta,
-- depois de conferir o token da pessoa) lê e escreve. anon/authenticated revogados
-- (ALTER DEFAULT PRIVILEGES do projeto concede tudo a eles).
--
-- Renumerada 0164 → 0168 ao juntar os ramos (06/12): a 0167 (uso da IA) já está
-- aplicada e a 0164 fica para o ramo assessor-hora-de-sair. A 0169 (Google) recria
-- os mesmos dois CHECKs com a UNIÃO dos valores (iPhone + Google).
--
-- Reversível: tabelas novas (drop sem perda de nada que exista hoje) e listas que só
-- crescem (voltar às da 0070/0157 enquanto não houver linha com os valores novos).

create table if not exists public.assessor_iphone_conexoes (
  telefone          text not null,
  conector          text not null check (conector in ('calendario', 'contatos', 'lembretes')),
  sincronizado_em   timestamptz not null,
  total             integer not null default 0 check (total >= 0),
  -- Calendário: os calendários escolhidos; Lembretes: as listas. [{id, nome}]
  calendarios       jsonb not null default '[]'::jsonb,
  lote              uuid not null,
  primary key (telefone, conector)
);

create table if not exists public.assessor_iphone_eventos (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  lote          uuid not null,
  id_aparelho   text not null check (char_length(id_aparelho) <= 300),
  calendario    text check (char_length(calendario) <= 120),
  titulo        text not null check (char_length(titulo) <= 300),
  inicio        timestamptz not null,
  fim           timestamptz not null,
  dia_inteiro   boolean not null default false,
  local         text check (char_length(local) <= 300)
);
create index if not exists assessor_iphone_eventos_tel_inicio_idx on public.assessor_iphone_eventos (telefone, inicio);
create index if not exists assessor_iphone_eventos_lote_idx on public.assessor_iphone_eventos (telefone, lote);

create table if not exists public.assessor_iphone_contatos (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  lote          uuid not null,
  id_aparelho   text not null check (char_length(id_aparelho) <= 200),
  nome          text not null check (char_length(nome) <= 200),
  telefones     text[] not null default '{}' check (cardinality(telefones) <= 6),
  emails        text[] not null default '{}' check (cardinality(emails) <= 6)
);
create index if not exists assessor_iphone_contatos_lote_idx on public.assessor_iphone_contatos (telefone, lote);

create table if not exists public.assessor_iphone_lembretes (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  lote          uuid not null,
  id_aparelho   text not null check (char_length(id_aparelho) <= 300),
  lista         text check (char_length(lista) <= 120),
  titulo        text not null check (char_length(titulo) <= 300),
  vence_em      timestamptz,
  dia_inteiro   boolean not null default false
);
create index if not exists assessor_iphone_lembretes_lote_idx on public.assessor_iphone_lembretes (telefone, lote);

create table if not exists public.assessor_iphone_escritas (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  pendencia_id  uuid not null unique references public.assessor_pendencias (id),
  tipo          text not null check (tipo in ('evento', 'lembrete')),
  dados         jsonb not null,
  estado        text not null default 'aguardando' check (estado in ('aguardando', 'gravada', 'falhou', 'cancelada')),
  erro          text check (char_length(erro) <= 500),
  criado_em     timestamptz not null default now(),
  resolvida_em  timestamptz
);
create index if not exists assessor_iphone_escritas_aguardando_idx
  on public.assessor_iphone_escritas (telefone, criado_em)
  where estado = 'aguardando';

alter table public.assessor_iphone_conexoes enable row level security;
alter table public.assessor_iphone_eventos  enable row level security;
alter table public.assessor_iphone_contatos enable row level security;
alter table public.assessor_iphone_lembretes enable row level security;
alter table public.assessor_iphone_escritas enable row level security;

revoke all on table public.assessor_iphone_conexoes  from public, anon, authenticated;
revoke all on table public.assessor_iphone_eventos   from public, anon, authenticated;
revoke all on table public.assessor_iphone_contatos  from public, anon, authenticated;
revoke all on table public.assessor_iphone_lembretes from public, anon, authenticated;
revoke all on table public.assessor_iphone_escritas  from public, anon, authenticated;

grant select, insert, update, delete on table public.assessor_iphone_conexoes  to service_role;
grant select, insert, update, delete on table public.assessor_iphone_eventos   to service_role;
grant select, insert, update, delete on table public.assessor_iphone_contatos  to service_role;
grant select, insert, update, delete on table public.assessor_iphone_lembretes to service_role;
grant select, insert, update, delete on table public.assessor_iphone_escritas  to service_role;

-- As listas dos CHECKs (o checks.test.ts compara com o código).
alter table public.assessor_pendencias drop constraint if exists assessor_pendencias_acao_check;
alter table public.assessor_pendencias
  add constraint assessor_pendencias_acao_check
  check (acao in ('criar', 'remarcar', 'cancelar', 'recado', 'recados', 'reuniao_externa', 'conciliar', 'iphone_evento', 'iphone_lembrete'));

alter table public.assessor_permissoes drop constraint if exists assessor_permissoes_chave_check;
alter table public.assessor_permissoes
  add constraint assessor_permissoes_chave_check
  check (chave in ('agenda_criar','agenda_remarcar','agenda_cancelar','recado','reuniao_externa','conciliar','iphone'));
