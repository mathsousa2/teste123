-- ════════════════════════════════════════════════════════════════════════
-- 0060 — `resultado_congelado` ganha o SNAPSHOT do fechamento.
--
-- Leva 4 da DRE por natureza (15/09/2026): quando o admin fecha o mês
-- (`setMonthClose`), o servidor calcula e GRAVA na linha da unidade
-- (`user_id is null`) os números que o portal do investidor lê — a DRE
-- (`calcMonth`) e a DFC (`dfcDoMes` sobre o extrato classificado). O
-- investidor NÃO pode calcular o caixa: `banco_transacoes`/`banco_saldos`/
-- `banco_contas` têm SELECT só para admin (medido). E o número que ele vê
-- não pode mudar depois (decisão 2026-09-15_1626). A RLS desta tabela já
-- deixa quem tem acesso financeiro à unidade ler (`resultado_congelado_
-- select_authenticated`) — é por aí que o portal lê o snapshot.
--
-- ── O QUE HÁ NO BANCO (medido em 15/09/2026, só SELECT) ─────────────────
--
--   information_schema.columns de public.resultado_congelado: 16 colunas
--   (id, unit_id, ano, mes, user_id, observacao, ativo, created_by,
--   created_at, updated_at, fechado, resultado_valor, resultado_manual,
--   destino, destino_escopo, observacao_auto).
--   9 linhas, todas de unidade; 3 `fechado` (ari/rdp/tai 2026-05), todas
--   com `resultado_valor` NULL; 0 `resultado_manual`; 0 por investidor.
--
-- ── O QUE MUDA ───────────────────────────────────────────────────────────
--
--   Só ADD COLUMN, todas NULL, nenhuma linha tocada. Mês já fechado sem
--   snapshot fica com as colunas nulas — o portal diz «caixa não medido
--   neste mês — fechado antes do registro do caixa; reabra e feche de novo
--   para gravar», e a DRE continua saindo das entries como hoje (§3: nulo
--   é «não sei», nunca zero). Reabrir o mês (`reopenMonth`) volta as onze
--   colunas a NULL, como já faz com `resultado_valor`.
--
--   `resultado_valor`/`resultado_manual`/`ativo`/`destino*` FICAM (§4 do
--   CLAUDE.md: não se apaga dado) — o CÓDIGO que as lia/gravava sai nesta
--   leva (override do resultado e congelamento, decisão 1626).
--
-- Reversível: `alter table … drop column` das onze colunas — só depois de
-- o portal deixar de lê-las (freeze.functions.ts, portal.tsx).
-- ════════════════════════════════════════════════════════════════════════

alter table public.resultado_congelado
  add column if not exists receita_bruta    numeric     null,
  add column if not exists receita_liquida  numeric     null,
  add column if not exists despesa_total    numeric     null,
  add column if not exists resultado        numeric     null,
  add column if not exists recebimentos     numeric     null,
  add column if not exists pagamentos       numeric     null,
  add column if not exists caixa_gerado     numeric     null,
  add column if not exists saldo_fechamento numeric     null,
  add column if not exists reserva          numeric     null,
  add column if not exists distribuivel     numeric     null,
  add column if not exists snapshot_em      timestamptz null;

comment on column public.resultado_congelado.receita_bruta    is 'Snapshot do fechamento (leva 4, 15/09/2026): receita bruta da DRE (calcMonth) no momento em que o mês foi fechado.';
comment on column public.resultado_congelado.receita_liquida  is 'Snapshot do fechamento: receita líquida da DRE.';
comment on column public.resultado_congelado.despesa_total    is 'Snapshot do fechamento: despesa total da DRE (sem principal e sem CAPEX).';
comment on column public.resultado_congelado.resultado        is 'Snapshot do fechamento: resultado da DRE — o que o portal mostra em «Seu resultado».';
comment on column public.resultado_congelado.recebimentos     is 'Snapshot do fechamento: recebimentos da DFC (dfcDoMes). NULL = caixa não medido no fechamento.';
comment on column public.resultado_congelado.pagamentos       is 'Snapshot do fechamento: pagamentos da DFC. NULL = caixa não medido.';
comment on column public.resultado_congelado.caixa_gerado     is 'Snapshot do fechamento: caixa gerado = operacional − CAPEX − principal. NULL = caixa não medido.';
comment on column public.resultado_congelado.saldo_fechamento is 'Snapshot do fechamento: saldo na ponta de fechamento (leitura do dia 1 do mês seguinte). NULL = ponta não lida.';
comment on column public.resultado_congelado.reserva          is 'Snapshot do fechamento: reserva de 13º/férias (1/12). NULL = Salários em branco (não medida).';
comment on column public.resultado_congelado.distribuivel     is 'Snapshot do fechamento: max(0, min(resultado, caixa_gerado − reserva)). NULL = caixa não medido — «—», nunca zero.';
comment on column public.resultado_congelado.snapshot_em      is 'Quando o snapshot foi gravado (o fechamento). NULL = mês fechado antes do registro do caixa.';
