---
tipo: referencia
area: finance
---

# Financiamentos — estado da implementação

Última atualização: **11/08/2026**. Complementa `Financiamentos_Conferencia_e_Novo_Formato_2026-08-10.md` (a análise) e `Financiamentos_RDP_Snapshot_2026-08-10.md` (o retrato de antes).

**As 5 fases estão no ar e publicadas em produção.** O que falta é validação com dado real, listada no fim.

---

## 1. CADASTRO ANTIGO (`extras`) CORRIGIDO

Os 9 financiamentos da RDP foram refeitos do zero a partir dos contratos. Backup do estado anterior em `_backup_extras_rdp_20260810` (56 linhas — pode ser removida quando não for mais necessária).

- Entrou o **FGI de R$ 2 milhões** (R$ 66.193,32/mês) que nunca existiu no sistema.
- Corrigidos: CDC Life Fitness (10 meses adiantado), CDC Aricanduva 815K (3 meses), CDC X4 (1 mês + valor 8.412,59), CDC Aricanduva 370K (9.846,72).
- **LIFE (ARICANDUVA) reclassificado** para `kind='investimento'`, rótulo "APORTE ARICANDUVA (Life Fitness)" — decisão do Gustavo: aporte sem retorno.
- ROTHA mantido, marcado quitado (jun/2026).

Essas linhas continuam no banco mas **saíram do cálculo** na Fase 2 (não foram apagadas — servem de backup).

## 2. MODELO NOVO

**Tabelas:** `financiamentos` (cabeçalho: unidade pagadora, titular, titular_cnpj, banco, nº, modalidade, contas, datas, prazo, liberado, IOF, TAC, prêmio, juros de carência, financiado, taxa a.m./a.a., CET a.m./a.a., saldo devedor + data, status, label, notes, pdf_url) · `financiamento_parcelas` (cronograma, `vencimento` como `date` real — **não** 0-indexed) · `financiamento_amortizacoes`.

**Código:** `financiamentos.functions.ts` · `financiamentoChecks.ts` (as 5 conferências) · `amortizacaoSim.ts` (motor do simulador) · `santanderParser.ts` (leitor do PDF) · `cnpj.ts` · `components/finance/FinanciamentosPainel.tsx` (painel compartilhado) · `ImportarContratoPdfDialog.tsx`. Bucket privado `financiamentos` no Storage, RLS por unidade.

**Onde fica na interface** (decidido em 11/08, corrigindo a Fase 1): o menu tem **7 abas**, sem aba própria de Financiamentos. O painel vive **dentro de Cadastros**, seguindo a regra do app de que tudo que se cadastra fica lá. A rota `/finance/financiamentos` continua viva para link direto e é onde ficam os KPIs de dívida (saldo devedor, parcela do mês, juros no mês, custo médio a.m., próxima quitação); dentro de Cadastros aparece só a linha-resumo. O simulador fica na aba **Projeção**.

**Como se cria um contrato:** importando o PDF do banco é o caminho principal — é ele que traz o cronograma e passa pelas 5 conferências. Existe também **cadastro manual** ("cadastrar sem documento"), com aviso explícito de que sem cronograma aquele contrato não alimenta a linha de Juros do DRE. Foi o caso do ROTHA que provou a necessidade.

## 3. DADOS CARREGADOS E CONFERIDOS

**9 contratos · 438 parcelas.** As 4 conferências fecharam com diferença **0,00** em todos os 8 contratos com documento:

parcelas = prazo · Σ amortizações = valor financiado · Σ saldo atual (a pagar) = saldo devedor · amortização+juros = parcela em toda linha.

| Mês | Parcelas | Amortização | Juros |
|---|---:|---:|---:|
| jun/2026 | 171.256,00 | 95.948,85 | 75.307,15 |
| jul/2026 | 159.213,54 | 87.611,25 | 71.602,29 |
| ago/2026 | 159.213,54 | 86.563,35 | 72.650,19 |

Os totais são idênticos aos do modelo antigo — a virada **não mudou nenhum resultado mensal**, só deixou de esconder o juro. A linha `juros` do DRE saiu de zero.

**Duas derivações registradas** (não vieram legíveis do documento, fechadas por conta e confirmadas sozinhas):
- FGI 2 Milhões, parcela 48: amortização R$ 65.266,41, encargos R$ 926,91 — que é exatamente 1,42% a.m. sobre a amortização.
- CDC X4, parcela 5: saldo derivado contra o saldo devedor oficial. Uma linha da coluna de desconto daquele documento não fecha com a curva (a coluna de amortização fecha ao centavo).

**Pagamentos fracionados** agregados numa linha por parcela: Life Fitness p3 (2 débitos) e FGI 2 Milhões p9 (19 débitos entre 17 e 20/07/2026, com R$ 47,24 de mora).

## 4. REGRAS DE NEGÓCIO GRAVADAS NO APP

- **Juros** = `valor_parcela − amortizacao`. Os moratórios ficam registrados na parcela mas **não** entram na linha de juros, porque não compõem a parcela e mudariam o resultado do mês.
- **Amortização extraordinária** é 100% amortização e 0% juros — linha própria `amortizacao_extra` no Não Operacional, fora da despesa operacional. Derruba caixa, não derruba resultado.
- **Trava de fechamento**: mês com amortização registrada e cronograma não reimportado (`saldo_devedor_em` anterior à amortização) não fecha. "Fechar mesmo assim" só para admin, com observação no `resultado_congelado`.
- **Redução de parcela** não é recalculada pelo app — só registrada, com aviso para reimportar. Só *redução de prazo* é calculada aqui.
- **Leitor de PDF** é determinístico, sem IA, e só aceita PDF com camada de texto. Foto de papel é recusada com instrução para salvar o PDF direto do internet banking. Se qualquer uma das 5 conferências falhar, **não grava nada**.

## 5. BUGS ENCONTRADOS E CORRIGIDOS NO CAMINHO

- **Entrada avulsa eterna**: a "Venda Elevações Pélvicas" (R$ 11.000, jun/2026) aparecia em todos os meses seguintes. Causa em `isActiveInMonth` (`combine.ts`): extra sem data de fim **e** sem número de parcelas vale para sempre. Registro corrigido; e agora entrada/despesa extra exigem duração explícita ("Só este mês" é o padrão), com selo "sem fim definido" nas antigas.
- **Integração EVO travada em junho**: `integracao-evo.tsx` mandava `{ year: 2026, month: 5 }` fixo nas três ações e tinha "junho" escrito nos rótulos, ignorando o seletor de período. As server functions já aceitavam ano/mês. Corrigido.
- Formatação do campo "Principal (R$)" no modal de amortização (mostrava `413562,2399999`).

---

## 6. O QUE FALTA — validação com dado real

1. **Testar o leitor com um PDF de verdade.** O parser foi validado contra um documento sintético; os 8 PDFs desta sessão eram fotos de papel (zero texto extraível) e seriam corretamente recusados. Falta salvar um PDF direto do internet banking e importar.
2. **Preencher os CNPJs** dos 4 titulares — o campo existe, os documentos do banco só traziam a razão social.
3. **ROTHA**: sem documento. Está com 100% da parcela como amortização e zero juros, então o juro de jun/2026 está subestimado em valor desconhecido. Confirmar também se foi quitação ou refinanciamento.
4. **Troco da amortização**: ao amortizar, sobra um resto que não completa a parcela seguinte (no teste, R$ 5.096,23 de R$ 80.000). Na prática o banco aplica o valor inteiro. Conferir o critério real na primeira amortização.
5. **Filtro da importação EVO** (achado F2 de 25/07, ainda aberto): o dump de recebíveis traz só `payment_type = 'Deposit'`, 5% do faturamento.

---

## 7. NÚMEROS DE REFERÊNCIA (05/08/2026)

Saldo devedor **R$ 4.884.408,66** · a pagar até o fim **R$ 6.303.989,55** · juros futuros **R$ 1.419.580,89** · taxa média ponderada **1,495% a.m.** (CET 1,629%) · custo de carregar a dívida ~**R$ 73.000/mês**.

Por titular: Panificação Rosa R$ 2.623.139,90 · Academia Aricanduva R$ 1.895.956,22 · Academia X4 R$ 266.177,21 · Academia Rio das Pedras R$ 99.135,33. A RDP paga tudo, mas só 2,0% do saldo é de contrato próprio.

Simulação: R$ 80 mil/mês a amortizar zera a dívida em **fev/2029** em vez de mai/2030, economia **R$ 491.134** — ou **jul/2028** e **R$ 593.417** reinvestindo as parcelas liberadas.

---

## 8. NOTA DE PROCESSO

Uma mensagem enviada ao agente do Lovable enquanto a fila estava **pausada** foi aceita como "enfileirada" mas **nunca virou mensagem** — sumiu ao despausar. Vale conferir o histórico quando a fila estiver pausada; não dá para confiar no retorno de enfileiramento.

