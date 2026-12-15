-- 0167 · Quanto a IA do Matheus IV gasta, resposta a resposta (06/12/2026).
--
-- Uma linha por chamada à API do Claude (uma resposta pode ter várias rodadas
-- de ferramenta). Guarda os tokens como a API devolve e o custo em dólar
-- calculado na hora com a tabela do modelo. Só o servidor grava e lê
-- (service role); o painel do dono lê pela função de admin.
--
-- Reversível: tabela nova; nada existente muda.

create table if not exists public.assessor_uso_ia (
  id             bigserial primary key,
  telefone       text,
  modelo         text not null,
  rodada         integer not null default 0,
  entrada        integer not null default 0,
  cache_escrita  integer not null default 0,
  cache_leitura  integer not null default 0,
  saida          integer not null default 0,
  custo_usd      numeric(12, 6),
  criado_em      timestamptz not null default now()
);

create index if not exists assessor_uso_ia_criado_idx on public.assessor_uso_ia (criado_em);

alter table public.assessor_uso_ia enable row level security;
