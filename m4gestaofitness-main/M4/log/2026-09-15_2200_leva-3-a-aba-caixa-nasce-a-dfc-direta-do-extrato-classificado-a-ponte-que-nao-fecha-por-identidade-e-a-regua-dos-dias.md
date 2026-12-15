---
data: 2026-09-15 22:00 UTC
titulo: Leva 3 da DRE por natureza — nasce a aba «Caixa» (commit 764648f0): a DFC direta lida do extrato já classificado pelo motor de reconhecimento, a ponte indireta com Δ de livro próprio (que pode não fechar), a régua das pontas e dos dias medida contra os 7 dias reais; régua limpa 102 / 1.444
estado: NÃO no main — ramo `dre-por-natureza` 764648f0 (10 commits à frente de origin/main 4ebfe309), empurrado. Nenhuma migration nesta leva (a 0057–0059 continuam aplicadas). A aba não foi vista no navegador (sem login). O workflow atravessou um desligamento do Mac (corretor pausado ~2 h e retomado) sem perder nada
resumo: `/finance/caixa` (só admin: as tabelas do banco têm RLS de admin) mostra a DFC pelo método direto — recebimentos por linha de receita, pagamentos por grupo de despesa, investimento, financiamento (principal = Σ parcelas − Σ juros no agregado), neutros (ContaMax ida/volta; empresas do grupo com o LÍQUIDO na variação: medido, o grupo não é neutro), variação = o mesmo `caixa` do retrato da Conciliação (teste congela a identidade) — construída em `dfc.ts` sobre as linhas do extrato que `getRetratoDoMes` já classifica (agora com `rowId` e `juros` por linha; classificação intocada). A ponte (indireto) usa Δ a receber do EVO por competência só com corrida completa e Δ a pagar «não medido — os cadastros ainda não têm vencimento»: nunca fecha por identidade. `reguaDiaria.ts` confere saldo(d+1) − saldo(d) = lançamentos de d por janela, com leitura fora de hora fora e rendimento até 0,1 %/dia como estado próprio — medida contra os 7 dias de leituras de RDP (09–15/09). Revisão de duas lentes: 18 achados, 16 corrigidos. Régua na pasta limpa do commit: tsc 0 · build ok · **102 arquivos / 1.444 testes** (leva 2b: 99 / 1.388; +3, +56)
area: finance
tipo: registro
---

## O que a leva 3 fez (commit `764648f0`)

- **`src/lib/finance/caixa/dfc.ts`** (puro): `dfcDoMes({ linhas, customRows, entries, month, salarios, aReceber })` — recebimentos (uma linha por `rec` do SCHEMA, entradas extras, «sem destino»), pagamentos por `GRUPOS_DESPESA` na ordem do SCHEMA (juros do cronograma em `financeiro`; `da` só com aviso), `= caixa operacional`, investimento (em branco → «—», nunca zero), financiamento (principal com piso no agregado e bandeira `jurosNaoCabem`; amortização extra; aportes ±; entradas de empréstimo), neutros (bolso ida/volta; grupo ida/volta + líquido + o que veio com destino dado), `variacao` = `retratoDoMes(linhas).caixa`, `caixaGerado` = operacional − CAPEX − principal, reserva 1/12 em três estados (valor · «não tem» → 0 · em branco → null), ponte (Δ a receber = a receber do mês − do anterior, ou null; Δ a pagar null; «pela DRE» e «diferença» só com os dois Δ). `grupoDoDestino` resolve linha, grupo ou custom row; desconhecido conta à parte.
- **`src/lib/finance/caixa/reguaDiaria.ts`** (puro): leituras diárias de `banco_saldos` (há desde 09/09, uma por conta por dia, 06:10 SP) × lançamentos por dia; janelas quando há dia sem linha; leitura depois das 09:00 SP sai como «fora de hora»; diferença positiva até 0,1 %/dia do saldo = estado «rendimento» (CDI ≈ 0,055 %/dia); sem dois dias consecutivos → null («sem leitura» ≠ «não fecha»). Medida contra RDP 09–15/09: 09/09 fora de hora (11:40); 12–14/09 viram uma janela (−25,09, não fecha); 10/09 +13,80 e 11/09 +0,45 rendimento.
- **`src/lib/finance/caixa.functions.ts`**: `getCaixaDoMes` — contas ativas, `banco_saldos` do dia 1 ao dia 1 seguinte (pontas via `pontasDoMes`; leituras diárias; última leitura; `finished_at` da corrida do EVO), entries do mês como Lançamentos lê (`monthly_entries` + `loadExtras` + `extrasByRowForMonth` + `combineEntries` + `activeCustomRows`), `salarios` por `estadoDaLinha`, EVO por competência (`evo_dump_runs` complete + `agregarDump().inadimplencia` deste mês e do anterior). `error` lido nas seis consultas. A tela junta com `getRetratoDoMes` (mesma `queryKey` da Conciliação — cache compartilhado).
- **`retratoDoMes.functions.ts`**: `LinhaDoExtrato` ganha `rowId` (vencedora da arbitragem) e `juros`; nada mais muda.
- **Tela `caixa.tsx` + `src/components/finance/caixa/`** (`BlocoCaixa`, `Neutros`, `PonteCaixa`, `ReguaCaixa`, `Moeda`, `formato`): cabeçalho («Extrato até DD/MM», «Importar extrato» → integração bancária, «Conciliar N» → Conciliação, «Exportar» e «Fechar caixa» desabilitados com o motivo), régua «N de M linhas com destino», 4 cartões (Recebimentos · Pagamentos · Caixa gerado com a reserva · Saldo na ponta), blocos na ordem do mockup A, legenda, «Fechamento · a prova» com a ponte (chips por origem: DRE · cronograma · EVO competência × liquidação · vencimentos · extrato) e a régua (veredicto de `conferirMes` em palavras: fecha / não fecha / não dá para conferir; janelas; dias fora de hora; em aberto). Consolidado: «escolha uma unidade — o caixa é por conta bancária». Só admin (a aba idem) — `banco_contas`/`banco_saldos`/`banco_transacoes` têm SELECT só para admin; a direção entraria numa tela onde nenhuma consulta responde.
- **Peças da 2b estendidas**: `Faixa` ganha `sufixo`; `ChipOrigem` ganha `dre`, `cronograma`, `evo_competencia`, `vencimentos`, `sugerido`.
- **Testes**: `dfc.test.ts`, `reguaDiaria.test.ts` (com os números medidos), `pecas.test.tsx` da caixa. 102 / 1.444.

## Saídas da régua e decisões que ficaram declaradas

- **Empresas do grupo não é neutro**: o mockup tinha ida = volta; medido em 13 meses de RDP, o líquido do grupo sai/entra da conta — o bloco mostra ida/volta como pedido, mas o líquido entra na variação e aparece na ponte como linha própria; senão «não explicado» seria o grupo.
- A régua «N de M com destino» conta linha de balde bolso/grupo/financiamento sem `rowId` como «com destino» (o balde vale como destino) — o «Conciliar N» do cabeçalho pode não bater com a fila da Conciliação; medir os dois no navegador e escolher.
- Δ a receber é «não recebido na data da corrida do EVO», não o saldo a receber no fim do mês — o cético provou que só a fórmula «(+) recebido no mês de competências anteriores» fecha o exemplo; exige consulta nova e dumps reimportados. **Decisão do Gustavo** (a) ou manter; hoje nada aparece (`evo_dump_runs` vazia → «não medido»).
- A DFC não relê o extrato: usa a mesma server fn da Conciliação (uma cadeia de reconhecimento, §2).
- `--primary` como texto no h1 de Lançamentos (`text-primary`, 2,76:1) continua — fora do brief desta leva; a Caixa nasceu com `text-foreground`. Dívida nomeada.
- Teto do rendimento (0,1 %/dia) e hora-limite (09:00 SP) são parâmetros meus, com o porquê no arquivo.

## ⚠️ Erros (do implementador, pegos pela revisão; corrigidos)

- A ponte subtraía a inadimplência duas vezes (resultado já líquido dela + Δ a receber com o mesmo número) — refeita.
- Piso do principal linha a linha em vez de no agregado; sinal do bloco quando entra mais do que saiu; duas convenções de sinal e duas tolerâncias entre ponte e régua; `--primary` como texto; dinheiro em prosa fora da mono; identificadores de código no texto da tela; «neutro» no cabeçalho com líquido ≠ 0.
- Meu: o workflow ficou ~2 h parado com o Mac desligado — o corretor retomou sozinho; nada perdido, mas o relógio do registro esconde a pausa.

## ⏳ O que só o navegador prova

- `http://localhost:5175/finance/caixa` logado (ou o preview da Vercel): a aba, a ordem dos blocos, os cabeçalhos longos a 390 px, a régua com os 7 dias reais de RDP, a ponte com «não medido» nos dois Δ, o Conciliar N × a fila da Conciliação, o cartão de saldo no mês em andamento.

## ⏳ Pendências

- Leva 4: o portal do investidor (mockup 1609/1615/1626; override e congelamento saem). Depois: «Abaixo da linha» sai de Lançamentos (só quando a Caixa for vista); o h1 de Lançamentos sem `text-primary`; rótulo «Amortização» da Projeção.
- Decisões: fórmula do Δ a receber; «Conciliar N»; teto do rendimento; texto do bloco dos neutros (a/b/c no docblock de `Neutros.tsx`); a aba Conciliação visível à direção com rota só de admin (anterior a esta leva).
- Continuam: rodar a importação por competência logado (leva 2a); relatório Getnet; sonda em julho; seguro; contador.
