-- ════════════════════════════════════════════════════════════════════════
-- 0039 — o SALDO. A metade do produto que já está contratada e não é lida.
--
-- 🔴 POR QUE ISTO EXISTE.
--
-- O cabeçalho do `worker-banco.js` diz, textual: «O aplicativo no Santander só
-- tem "Saldo e Extrato" contratado». Lemos o extrato. O saldo, não — e a falta
-- dele custa três coisas, todas medidas em 09/09/2026:
--
--  1. NÃO EXISTE PROVA DE QUE O EXTRATO ESTÁ COMPLETO. `saldo(d) − saldo(d−1)`
--     tem de bater com a soma dos lançamentos do dia. É a única régua que
--     fecha. Hoje, se uma página do dump se perder, ninguém percebe: não há
--     contra o que conferir.
--
--  2. O CAIXA NÃO ESTÁ NA CONTA CORRENTE. Medido sobre 11.970 lançamentos de
--     01/09/2025 a 09/09/2026:
--
--       unidade          resultado da operação   variação do saldo da conta
--       Rio das Pedras      +R$ 2.015.353,43            −R$ 4.395,62
--       Aricanduva          +R$   981.032,24            −R$    15,30
--       Taipas              +R$   187.462,55             R$     0,00
--
--     R$ 3,18 milhões de resultado e R$ 4.410,92 de variação de saldo. A conta
--     corrente é um corredor: o CONTAMAX varre tudo à noite. O dinheiro está na
--     aplicação, que o M4 não enxerga.
--
--  3. O FLUXO NÃO RECUPERA O ESTOQUE. Taipas RESGATOU R$ 35.409,93 a mais do
--     que aplicou na janela — só possível se já havia saldo lá antes dela.
--     Somar aplicações e resgates NÃO devolve quanto tem. Só o saldo devolve.
--
-- ⚠️ E 42,8% do VOLUME do extrato não é operação: 29,9% é a aplicação (só 6,4%
--    das linhas), 9,4% é dinheiro entre empresas do grupo, 3,4% financiamento.
--    Segmentar sem saldo é adivinhar de que caixa o dinheiro saiu.
--
-- ⭐ A ROTA, MEDIDA EM PRODUÇÃO em 09/09/2026 nas três contas:
--      GET https://trust-open.api.santander.com.br
--          /bank_account_information/v1/banks/{bank_id}/balances/{balance_id}
--    bank_id = 90400888000142 (CNPJ do Santander)
--    balance_id = agência(4) + "." + conta(12) — os MESMOS 17 caracteres que o
--                 extrato já usa, então o worker já sabe montar
--
-- 🔴 A DOCUMENTAÇÃO DO SANTANDER ESTÁ ERRADA NESTE PONTO. Ela escreve
--    `/banks/banks/{bank_id}/balances/...`, com `banks` DUPLICADO. Medido: essa
--    forma devolve 404 nas três contas; a forma com um `/banks/` só — a mesma
--    que a listagem de contas usa na mesma página — responde 200.
--    ⭐ Só se soube disso porque a sonda tentou as DUAS. Documentação é fonte,
--       não prova: a prova é a resposta do banco.
--
-- 🔴 ACHADO SEPARADO E MAIOR, da mesma documentação: o produto tem QUATRO
--    consultas e o worker usa UMA. Sobre o extrato efetivo — o que lemos —
--    o próprio banco escreve: «Deve ser unificado com a consulta ao Extrato de
--    Lançamentos Provisionados para uma VISÃO COMPLETA do extrato»
--    (GET /bank_account_information/v1/provisioneds/{provisioned_id}).
--    Ou seja: `banco_transacoes` pode não ser o extrato inteiro, por afirmação
--    do banco. Isso não é assunto desta migration, mas não pode ficar sem
--    registro em lugar nenhum.
--
-- 🔴 COLUNAS ANULÁVEIS DE PROPÓSITO (§3 do CLAUDE.md). Banco que não manda
--    `bloqueado` tem de produzir NULL — «não sei» —, nunca 0, que é «não tem».
--    São afirmações diferentes e a tela precisa poder distingui-las.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.banco_saldos (
  id           uuid primary key default gen_random_uuid(),
  conta_id     uuid not null references public.banco_contas(id) on delete cascade,
  data         date not null,

  -- ⭐ As TRÊS colunas são exatamente os três campos que a API devolve. Fonte:
  --    developer.santander.com.br/api/overview/balance-and-statement,
  --    documentação atualizada em 08/04/2026, lida em 09/09/2026:
  --    «Os campos de Saldos retornados pelo endpoint são: availableAmount,
  --     blockedAmount, automaticallyInvestedAmount.»
  --
  -- ⚠️ A primeira versão desta tabela tinha uma quarta coluna, `limite`, para o
  --    cheque especial. A API NÃO devolve isso. Coluna que nenhuma fonte pode
  --    preencher fica NULL para sempre, e NULL quer dizer «não sei» — ou seja,
  --    ela mentiria em toda linha, para sempre. Saiu.

  disponivel   numeric(14,2),   -- availableAmount
  bloqueado    numeric(14,2),   -- blockedAmount
  aplicado     numeric(14,2),   -- automaticallyInvestedAmount (o CONTAMAX)

  -- ⚠️ A resposta traz TRÊS campos de moeda, um por valor
  --    (availableAmountCurrency, blockedAmountCurrency,
  --    automaticallyInvestedAmountCurrency) — que a documentação não lista.
  --    Aqui fica uma coluna só porque as três vieram BRL nas três contas. Se um
  --    dia divergirem, o `bruto` tem a verdade e esta coluna vira três.
  moeda        text not null default 'BRL',
  lido_em      timestamptz not null default now(),
  -- A resposta crua do banco, para quando a leitura estiver errada e for
  -- preciso descobrir por quê sem chamar a API de novo.
  bruto        jsonb not null,

  constraint banco_saldos_conta_data_unica unique (conta_id, data)
);

create index if not exists banco_saldos_conta_data_idx
  on public.banco_saldos (conta_id, data desc);

-- ── §4.2: RLS nasce desligado. Ligar sempre. ──────────────────────────────
alter table public.banco_saldos enable row level security;

-- Leitura: a MESMA forma das outras sete policies `banco_*`, medida em
-- 09/09/2026 — `<tabela>_admin_le`, `to authenticated`, `has_role` e mais nada.
-- ⚠️ A primeira versão desta linha trazia um `exists` sobre `banco_contas` que
--    não filtrava nada: o `has_role` já era a decisão inteira. Variação sem
--    motivo é o §2 do CLAUDE.md — uma fonte de verdade, nunca sabor por lugar.
drop policy if exists banco_saldos_admin_le on public.banco_saldos;
create policy banco_saldos_admin_le on public.banco_saldos
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role));

-- ⚠️ Sem policy de escrita, de propósito: ninguém escreve saldo pela API.
--    A única porta é a função abaixo, SECURITY DEFINER, e quem a atravessa é o
--    worker. Saldo é leitura do banco, não digitação de pessoa.

-- ── a porta de escrita, no molde do `banco_ingerir` ───────────────────────
create or replace function public.banco_saldo_ingerir(
  _conta_id uuid,
  _data     date,
  _bruto    jsonb,
  _disponivel numeric default null,
  _bloqueado  numeric default null,
  _aplicado   numeric default null
) returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- Mesma guarda do `banco_ingerir`: admin pela tela, service_role, ou o
  -- worker em conexão Postgres direta.
  if not public.banco_worker_autorizado() then raise exception 'forbidden'; end if;

  insert into public.banco_saldos
    (conta_id, data, disponivel, bloqueado, aplicado, bruto)
  values
    (_conta_id, _data, _disponivel, _bloqueado, _aplicado, _bruto)
  on conflict (conta_id, data) do update set
    disponivel = excluded.disponivel,
    bloqueado  = excluded.bloqueado,
    aplicado   = excluded.aplicado,
    bruto      = excluded.bruto,
    lido_em    = now();
end $$;

-- ── §4.1: as DUAS metades. `public` é conceito; `anon` e `authenticated` são
--    papéis NOMEADOS. Revogar de um não revoga do outro.
--    ⚠️ Mais apertado que o `banco_ingerir` de propósito: aquele é chamado
--    também pela tela do admin; este não tem caminho de tela nenhum.
revoke execute on function public.banco_saldo_ingerir(uuid, date, jsonb, numeric, numeric, numeric)
  from public, anon, authenticated;
grant  execute on function public.banco_saldo_ingerir(uuid, date, jsonb, numeric, numeric, numeric)
  to service_role, worker_banco;

-- ⚠️ Tabela nova nasce com `arwdDxtm` para `anon` e `authenticated` por causa
--    do ALTER DEFAULT PRIVILEGES do schema (§4.1). Aqui a escrita sai, nas duas
--    metades; a leitura fica de pé para `authenticated` e quem decide é a RLS.
revoke insert, update, delete, truncate on public.banco_saldos from public, anon, authenticated;
revoke select on public.banco_saldos from anon;
grant  select on public.banco_saldos to authenticated;

-- 🔴 A HORA DA LEITURA IMPORTA, e isto foi medido, não suposto.
--
-- Em 09/09/2026, 11h29 de São Paulo, Rio das Pedras devolveu
-- disponível R$ 99.528,19 e aplicado R$ 3.745,50. À noite, depois da varredura
-- do CONTAMAX, a divisão se inverte: o mesmo dinheiro muda de bolso.
--
-- ⭐ Consequência: `disponivel` e `aplicado` sozinhos não descrevem nada sem a
--    hora. O que é estável é a SOMA — e é ela o caixa. `lido_em` existe para
--    isso, e a leitura diária tem de acontecer sempre no mesmo horário, senão
--    a série compara maçã com laranja.
--
-- ⚠️ Eu já errei por causa disso: disse ao Gustavo que «o caixa está na
--    aplicação, que o M4 não enxerga», raciocinando pelo VOLUME anual do
--    CONTAMAX (R$ 8,26 milhões, 29,9% do extrato). Volume não é posição. A
--    posição, medida, é 96% em conta corrente ao meio-dia.

comment on table public.banco_saldos is
  'Saldo diário por conta, lido da API do Santander. A régua de completude do '
  'extrato: saldo(d) − saldo(d−1) tem de bater com a soma dos lançamentos de d.';
