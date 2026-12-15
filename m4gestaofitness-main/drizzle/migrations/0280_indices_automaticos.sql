-- 0280 · T1 · Índices automáticos (D-50; planta «Índices, tributos e folha»). Só cria; nada é apagado nem alterado.
-- Tabelas da PLATAFORMA: comuns a todos os clientes. Leitura para quem tem conta aprovada; escrita só pelo
-- servidor (service_role), pela rotina diária que lê o IBGE (SIDRA) e o Banco Central (SGS).
-- Valor = variação do mês em % (ex.: 0.52 = 0,52% no mês). Leitura que falha NUNCA vira zero: vira uma linha em
-- m4_indices_leituras com ok = false e o erro, e a rotina tenta de novo no dia seguinte.

create table if not exists public.m4_indices (
  indice     text        not null check (indice in ('ipca', 'inpc', 'igpm', 'selic')),
  mes        date        not null check (extract(day from mes) = 1),
  valor      numeric(12, 6) not null,
  unidade    text        not null default '% no mês',
  fonte      text        not null,
  fonte_url  text        not null,
  lido_em    timestamptz not null default now(),
  primary key (indice, mes)
);
comment on table public.m4_indices is 'Índices oficiais mês a mês (IPCA/INPC do IBGE, IGP-M/Selic do Banco Central). Plataforma: comum a todos os clientes. Escrita só pelo servidor.';

create table if not exists public.m4_indices_leituras (
  id       bigint generated always as identity primary key,
  indice   text        not null check (indice in ('ipca', 'inpc', 'igpm', 'selic')),
  em       timestamptz not null default now(),
  ok       boolean     not null,
  linhas   integer,
  erro     text
);
comment on table public.m4_indices_leituras is 'Cada tentativa de leitura de um índice: deu certo (quantos meses) ou falhou (o erro). Nunca se apaga.';
create index if not exists m4_indices_leituras_indice_em on public.m4_indices_leituras (indice, em desc);

alter table public.m4_indices enable row level security;
alter table public.m4_indices_leituras enable row level security;

-- O ALTER DEFAULT PRIVILEGES deste banco dá tudo a anon/authenticated: tira e devolve só a leitura.
revoke all on public.m4_indices, public.m4_indices_leituras from public, anon, authenticated;
grant select on public.m4_indices, public.m4_indices_leituras to authenticated;
grant all on public.m4_indices, public.m4_indices_leituras to service_role;
revoke all on sequence public.m4_indices_leituras_id_seq from public, anon, authenticated;
grant usage, select on sequence public.m4_indices_leituras_id_seq to service_role;

drop policy if exists m4_indices_ler on public.m4_indices;
create policy m4_indices_ler on public.m4_indices for select to authenticated
  using (public.is_approved(auth.uid()));
drop policy if exists m4_indices_leituras_ler on public.m4_indices_leituras;
create policy m4_indices_leituras_ler on public.m4_indices_leituras for select to authenticated
  using (public.is_approved(auth.uid()));
-- Sem policy de escrita: pela API ninguém escreve. O servidor (service_role) passa por cima do RLS.
