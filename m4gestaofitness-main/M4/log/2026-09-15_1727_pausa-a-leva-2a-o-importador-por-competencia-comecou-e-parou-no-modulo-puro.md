---
data: 2026-09-15 17:27 UTC
titulo: Pausa a pedido do Gustavo — a leva 2a (importador do EVO por competência) começou e parou no módulo puro; nada quebrado, nada commitado dela
estado: NÃO no main — ramo dre-por-natureza em d900fbea (leva 1 completa, empurrado). No worktree há UM arquivo novo não commitado, src/lib/integrations/evoCompetencia.ts (puro, sem consumidor, não quebra nada). O servidor do worktree (porta 5175) pode ser parado.
resumo: pausado às 2026-09-15 17:27 UTC por pedido («vou sair, você vai perder o sinal»). Estado limpo: leva 1 commitada e empurrada (6c7af33b + registro d900fbea); migration 0057 aplicada; a leva 2a estava no primeiro arquivo — evoCompetencia.ts com paraTimestampSp (fuso −03:00), janelaCompetencia e agregarDump (regime A: cancelado fora, não recebido = inadimplência, taxa só do recebido) — ainda sem chamador, sem teste, sem migration. O plano da leva 2a está neste registro para retomar
area: finance
tipo: registro
---

## Onde parou (para retomar sem reler a conversa)

- **Feito e empurrado:** leva 1 (motor por papel, 345 sítios, migration 0057, régua 95 / 1.318) — registro `2026-09-15_1722`.
- **Começado, não commitado:** `src/lib/integrations/evoCompetencia.ts` — módulo puro: `paraTimestampSp` (o EVO devolve hora local sem fuso; carimba −03:00), `janelaCompetencia(year, month0)` (datas civis para a API e instantes UTC da meia-noite de São Paulo para o banco), `agregarDump(rows)` (por forma; cancelado fora e contado à parte; destino de linha soma bruto; não recebido → `inadimplencia`; recebido → `totalFees` = bruto − pago). Nenhum consumidor ainda.
- **O plano da leva 2a** (medido antes de começar): (1) `evoScan.ts` aceita `campo: "competenceDate"`; (2) `importarRecebimentos` varre por competência, guarda TODOS os status (só filtra filial), substitui a janela por `competence_date`, carimba fuso nas cinco datas, e grava a completude numa tabela nova `evo_dump_runs` (unit, ano, mês, campo, complete, next_skip, items, requests, started/finished) — o dump truncado do registro 1504 era operacional: o botão «continuar» existe na tela, mas nada dizia que o mês ficou pela metade; (3) `evoImportPreview` lê pela janela de competência com `raw->>cancellationDate` e usa `agregarDump`; responde `inadimplencia`, `cancelados` e `completo`; (4) `EVO_DRE_ROWS` ganha `inadimplencia` (o `LancarEvoDialog` tem LABELS e `novos` por linha — o tsc aponta); (5) `evoFormas.ts`: «balance due» deixa de ser «fora» e vira linha `vendas` — na competência ele é a venda que ficou devendo (todos os 73 não recebidos de ago/26 eram Balance due) — e o teste `evoFormas.test.ts:38` vira; (6) migration **0058** `evo_dump_runs` com RLS e a policy de admin igual à de `evo_deposit_dump` (revogar de anon/authenticated as duas metades, grant a service_role); (7) tela `integracao-evo.tsx`: «por competência», completo/parcial, inadimplência na prévia; (8) testes: `evoCompetencia.test.ts` novo (fuso, janela, agregação), `evoFormas.test` (balance due), `evoScanPaginacao` (campo).
- ⚠️ Consequência de dado a registrar quando a leva fechar: o dump antigo (por recebimento, hora UTC-naive) e o novo (por competência, −03:00) coexistem por `(unit_id, id_receivable)`; cada mês re-importado corrige a si mesmo; a tabela de completude é o que diz quais meses valem.

## O que o Gustavo precisa saber ao voltar

- O ramo `dre-por-natureza` está no GitHub com a leva 1 inteira; o PR é dele. As telas com o motor novo ainda não foram vistas no navegador (5175 exige login).
- Produção continua no motor velho e não foi afetada pela 0057 (medido).
