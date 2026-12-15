---
data: 2026-09-14 17:30 UTC
titulo: A DRE reestruturada por natureza econômica, o caixa que não fecha em 5 de 5 dias, e o Finance que ninguém usa
estado: DESENHADO, NADA IMPLEMENTADO
resumo: Pesquisa de DRE contábil × gerencial, auditoria do SCHEMA atual (8 grupos, 46 linhas), três defeitos de motor em calcMonth, régua de completude do caixa reprovando em 5 de 5 dias medidos em RDP, e a correção do Gustavo de que o Finance não está em uso — o que derruba a camada de compatibilidade que eu tinha proposto.
area: finance
tipo: desenho
---

- **A decisão e o argumento que a fechou** — a DRE passa a ser organizada por **natureza econômica**, não por departamento, em 8 blocos com três subtotais que hoje não existem: Receita Líquida, Margem de Contribuição e EBITDA. O argumento que fechou: sem separar variável de fixo não há margem de contribuição, e sem margem de contribuição não há ponto de equilíbrio — que para academia é *o* número (quantos alunos ativos pagam a estrutura). Hoje royalties, FPP, taxas de cartão e EVO Recorrência (variáveis, % do faturamento) moram em `oper` ao lado de Contabilidade e Jurídico (fixos puros).

- **O Gustavo corrigiu a premissa central** — "o lado bom é que não fizemos lançamentos ainda, o sistema está em desenvolvimento mas não está em uso pelo financeiro". Isso derruba a camada de compatibilidade que eu tinha proposto (ver erro meu abaixo) e **inverte a ordem de trabalho**: a reestruturação dos grupos passa a vir PRIMEIRO, porque custa zero com a tabela vazia e cresce a cada mês lançado.

#### As medições — banco de São Paulo (`mfksixaunpfmzbhfwqqq`), somente SELECT, 14/09/2026

- **`SCHEMA` atual** (`src/lib/finance/schema.ts`): **8 grupos, 46 linhas** — confere com o registro de 09/09 (`2026-09-09_1909_motor-na-conciliacao`).
- **A camada de DRE está praticamente vazia**: `monthly_entries` **66 linhas** (competências 202605→202606, e **15 delas são KPI**, não dinheiro) · `extras` **59**, todas `rdp` · `custom_rows` **2** · `row_order` **8** · `banco_conciliacoes` **0**.
- ⚠️ **`resultado_congelado` tem 9 linhas indo de 202605 a 202611** — há meses fechados **no futuro**. Dado de teste.
- **As fontes NÃO estão vazias**: `banco_transacoes` **12.051 linhas, de 2025-09-01 a 2026-09-14** · `financiamentos` 8 · `financiamento_parcelas` 420 · dumps do EVO ~90 mil.
- **`monthly_entries.origem`, `origem_ref`, `valor_origem`, `ajuste_motivo`: 66 de 66 linhas com `null`.** As colunas existem e nunca foram usadas.
- **`banco_transacoes.valor` já traz o sinal** — `DEBITO` vai de −133.817,59 a −0,02; `CREDITO` de 0,01 a 142.981,89. O campo `credito_debito` é redundante para soma.

#### ⭐ A régua de completude do caixa reprova em 5 de 5 dias

O comentário da própria `banco_saldos` define a régua: `saldo(d) − saldo(d−1)` tem de bater com a soma dos lançamentos de `d`. Medido em Rio das Pedras, nos **únicos 6 dias com saldo gravado no banco inteiro** (09 a 14/09/2026, 18 linhas, 3 contas):

| Dia | Variação do saldo | Lançamentos | Qtd | Diferença |
|---|---:|---:|---:|---:|
| 10/09 | −5.311,76 | 0,00 | 7 | **−5.311,76** |
| 11/09 | +8.344,71 | 0,00 | 5 | **+8.344,71** |
| 12/09 | +7.429,22 | 0,00 | **0** | **+7.429,22** |
| 13/09 | −273,26 | 0,00 | **0** | **−273,26** |
| 14/09 | −100,58 | −373,84 | 4 | **+273,26** |

- 🔴 **Nenhum dos 5 dias fecha.** Total não explicado no período: **R$ 10.462,17**.
- ⚠️ Dias **12 e 13 têm saldo se movendo com ZERO lançamento importado**. A medição é essa; a leitura de que "o extrato desses dias não entrou" é inferência, não medição — confirmar em `banco_sync_execucoes`.
- ⚠️ **Hipótese a confirmar**: 11/09 tem `APLICACAO CONTAMAX` de −7.428,77 e 12/09 o saldo sobe +7.429,22 (diferença de 0,45). Parece um `RESGATE CONTAMAX` não importado.
- ⭐ **13/09 e 14/09 se cancelam exatamente** (−273,26 e +273,26): é lançamento com data defasada em um dia, não dinheiro perdido.
- **ContaMax move dinheiro entre `disponivel` e `aplicado` sozinho** — 3 movimentos em 6 dias só em RDP. **Caixa tem de ser `disponivel + aplicado`**; só `disponivel` faz todo sweep parecer saída de R$ 8 mil.
- ⚠️ **`aplicado` aparece NEGATIVO em 4 das 18 leituras** (−6,80, −3,40, −1.556,75, −373,84). Isso não é saldo de aplicação. Abrir o `bruto` e conferir o que o campo do Santander significa **antes** de somar no caixa.

#### 🔴 Três defeitos de motor em `calcMonth` (`src/lib/finance/schema.ts`)

- **`investimentos` sempre entra em `despesaTotal`**, inclusive quando `includeFin` é `false`. CAPEX não é despesa: é troca de caixa por ativo, **a mesma natureza da `amortizacao_extra`**, que o código exclui corretamente com o comentário "troca caixa por redução de dívida". Dois itens de natureza idêntica, tratamentos opostos.
- **`emprestimos` entra inteiro como despesa** — mas a parcela é principal + juros, e só os juros são despesa. **O dado já está separado**: `financiamento_parcelas` tem as colunas `amortizacao` e `encargos_remuneratorios`.
- **O id `juros` tem o nome "Tarifas bancárias"** — são naturezas diferentes (resultado financeiro × custo administrativo) num id só. Alguém vai lançar errado.
- ⚠️ **`imposto` está dentro do grupo `encargos`**, ao lado de INSS/FGTS/Sindicato. DAS/Simples é **dedução da receita**. É a mesma classe de erro do `darf` retirado em 09/09 — natureza certa, lugar errado.

#### O desenho

- **Oito blocos**: Receita Bruta → (–) Deduções → **= Receita Líquida** → (–) Variáveis → **= Margem de Contribuição** → Folha e Encargos · Ocupação · Manutenção · Marketing · Administrativo → **= EBITDA** → (–) D&A → EBIT → (–) Resultado Financeiro → Resultado Líquido.
- **Bloco "abaixo da linha", fora do resultado**: amortização de principal, amortização extraordinária, investimentos (CAPEX).
- **Tela de lançamentos com TRÊS estados por linha**: com valor · "não tem" declarado · em branco. Em branco **não vale zero** — o mês não fecha com linha sem resposta. É o §3 do CLAUDE.md virando controle de tela.
- **Etiqueta de origem por linha** (EVO · banco · cadastro · Care · calculado) usando as 4 colunas que existem e nunca foram usadas, com a tira de ajuste mostrando `valor_origem` → `value` + `ajuste_motivo` + autor.
- **Fechamento de caixa no 3º dia útil do mês seguinte, lendo o saldo DATADO do último dia** — não às 23h59 do dia 30. O saldo tem coluna `data`; lê-se depois, datado para trás. Não exige precisão de agendamento.
- **Saldo inicial não se grava** — é o saldo final do mês anterior, derivado. Gravar cria duas fontes de verdade. Só o primeiro mês da série precisa de semente.
- **O produto do fechamento é a diferença não explicada**, não o saldo. Diferente de zero aponta para uma de três coisas acionáveis: falta lançamento, falta extrato, ou é descasamento competência × caixa.
- Mockups publicados (fora do repo): DRE + caixa — `https://claude.ai/code/artifact/3f96690c-d72c-491b-b8a7-9ebe9e1e1306` · Tela de lançamentos — `https://claude.ai/code/artifact/3538f387-9769-4137-b3ee-38ede085eae9`

#### ⚠️ Erros meus nesta sessão

- **Propus uma camada de compatibilidade para um problema que não existe.** Sugeri manter os 46 `row_id` intactos e introduzir um atributo `natureza` no `DreRow` **como desvio de migração**, para não mexer em dado vivo. A premissa veio do CLAUDE.md ("o app é usado diariamente por 16 pessoas em três unidades, então corte precisa de data combinada") — que é verdade para Care e Legal e **falso para o Finance**. Eu tinha `monthly_entries` com 66 linhas na frente e não perguntei. **O atributo continua bom como desenho; a justificativa que dei para ele estava errada.** A lição: li a regra em vez de medir a tabela, e a regra descrevia outro módulo.
- **Calculei a régua de completude com o sinal invertido na primeira tentativa.** Assumi que `valor` era absoluto e que o sinal vinha de `credito_debito`, e dupliquei a negação nos débitos. As diferenças do primeiro cálculo (−22.000,78 no dia 10, entre outras) **estavam erradas**. Corrigi depois de medir `min`/`max` por `credito_debito`. Quase registrei número errado como medição.
- ⚠️ **O `read_me` do Visualizer falhou (HTTP 400) nas duas tentativas** e eu segui por outro caminho sem registrar na hora.

#### ⚠️ Pendências abertas

- **Não há agendador.** `pg_cron` está instalado com **0 jobs**; o worker funciona por fila (`banco_sync_pedidos`). O fechamento mensal precisa decidir entre job de `pg_cron` e tipo novo de pedido na fila.
- **`banco_conciliacoes_destino_ck` aceita um quinto destino, `cadastro`**, que o tipo TS não conhece e `banco_conciliado_por_linha` não lê — gravável e invisível para o DRE. Herdado de 09/09, continua aberto.
- **Decidir competência × caixa antes de existir hábito.** Hoje o lançamento mensal manual é regime de caixa disfarçado de DRE. Com o worker do banco no ar, dá para nascer com as duas visões separadas.
- **Decidir se as linhas de cadastro chegam preenchidas ou em branco** na tela de lançamentos. Preenchidas ganham velocidade; em branco ganham conferência.
- ⚠️ **O CLAUDE.md carrega uma restrição desatualizada** para o Finance (as "16 pessoas usam diariamente" / "corte precisa de data combinada"). Continua válida para Care e Legal. É exatamente o caso que o §0 descreve: regra que sobrevive à decisão que descrevia.
- **Limpeza do dado de teste é decisão do Gustavo.** As funções `wipe_finance_data()` e `wipe_unit_finance(p_unit_id)` existem no banco, mas o §4 e o §9 são explícitos: não apagar dado. Nada foi apagado nesta sessão.

#### A ordem de trabalho revisada

1. **Reestruturar o `SCHEMA` e o `calcMonth` juntos** — ids definitivos, sem mapa de tradução, mais os três defeitos de motor. Mesma frente porque mexem no mesmo arquivo e não há dado a migrar.
2. **Bloco de fechamento de caixa** — aditivo, não toca `calcMonth`, lê `banco_saldos` + `banco_transacoes` + o `MonthSummary` pronto.
3. **Tela de lançamentos com os três estados.**

⏳ Nada implementado. Nenhuma migration escrita. Nenhum commit.
