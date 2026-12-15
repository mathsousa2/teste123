---
tipo: referencia
area: finance
---

# Amortização antecipada — motor, critérios e cenários

**Data:** 11/08/2026 · **Unidade:** Rio das Pedras (única com financiamento cadastrado)
**Base:** 8 contratos Santander, 420 parcelas, conferidos contra os documentos originais.

---

## 1. A mecânica

Amortizar antecipadamente = **comprar parcelas futuras pelo valor presente**.

- Custo de eliminar uma parcela: `saldo_atual` (o valor presente que o banco cobra)
- Economia obtida: `valor_parcela − saldo_atual` (o desconto de juros embutido)
- **Retorno por real gasto: `(1 + i)^k − 1`**, onde `i` = taxa a.m. do contrato e `k` = meses restantes até aquela parcela

O custo cresce à taxa do contrato conforme o tempo passa: `custo = saldo_atual × (1+i)^t`, com `t` = meses desde `saldo_devedor_em`.

**Consequência central:** o prazo pesa tanto quanto a taxa. Uma parcela do FGI 2 Milhões (1,42% a.m., 39 meses à frente) devolve **73,5%** por real gasto; uma do CDC Life Fitness (1,85% a.m., 29 meses) devolve **70,0%**. A taxa maior perde.

---

## 2. Situação de partida (ago/2026)

| | |
|---|---|
| Saldo devedor total (VP) | R$ 4.884.408,66 |
| Parcela mensal somada | R$ 159.213,54 |
| Última parcela sem amortizar | 19/05/2030 |
| Total desembolsado sem amortizar | R$ 6.303.989,55 (46 meses) |

Contratos: FGI 2 Milhões (1,42%), CDC Movement (1,43%), CDC Aricanduva 815K (1,53%), CDC Aricanduva 370K (1,56%), CDC Total Health (1,56%), CDC X4 (1,57%), FGI 600K (1,60%), CDC Life Fitness (1,85%). ROTHA está com saldo zero e sem documento.

---

## 3. O critério de ataque vale 7 meses

Mesmos R$ 80.000/mês, três resultados diferentes:

| Critério | Quita em | Meses | Economia | Amortizado |
|---|---|---|---|---|
| Maior taxa *(era o padrão — errado)* | fev/2029 | 31 | R$ 492.489 | R$ 2.367.287 |
| Maior desconto por real *(padrão novo)* | ago/2028 | 25 | R$ 604.441 | R$ 1.986.110 |
| Vencimento mais distante *(mais rápido)* | jul/2028 | 24 | R$ 597.553 | R$ 1.902.511 |

O critério de maior taxa gasta **R$ 381 mil a mais** e termina **7 meses depois**. Era um erro de otimização, não uma escolha estratégica.

**Piso matemático com R$ 80k/mês: julho de 2028.** Testados cinco ordens de compra contra cada mês-alvo de abr/2028 a out/2028, calculando o custo exato de comprar todas as parcelas posteriores ao alvo — nenhuma ordem viabiliza jun/2028 ou antes.

### Como escolher

- **Maior desconto/real** → maximiza a economia
- **Vencimento mais distante** → minimiza o prazo (o mês de quitação é ditado pela parcela viva mais distante)
- **Maior taxa** → mata contratos inteiros mais cedo; é o único que dá **alívio progressivo da parcela mensal** ao longo do caminho
- **Menor saldo** → bola de neve

Velocidade máxima e alívio de caixa progressivo são objetivos **opostos** aqui. Com "mais distante", os contratos só morrem no fim (jun e jul/2028) e a saída fica travada em R$ 239.214/mês por 22 meses.

---

## 4. Tabela orçamento × prazo (critério "vencimento mais distante")

| Amortização/mês | Saída total/mês | Quita em | Meses | Economia |
|---|---|---|---|---|
| — | R$ 159.214 | mai/2030 | 46 | — |
| R$ 40.000 | R$ 199.214 | mai/2029 | 34 | R$ 388.152 |
| R$ 60.000 | R$ 219.214 | nov/2028 | 28 | R$ 507.903 |
| R$ 80.000 | R$ 239.214 | jul/2028 | 24 | R$ 597.553 |
| R$ 100.000 | R$ 259.214 | mai/2028 | 22 | R$ 670.285 |
| R$ 120.000 | R$ 279.214 | mar/2028 | 20 | R$ 734.062 |
| R$ 140.000 | R$ 299.214 | fev/2028 | 19 | R$ 787.326 |
| R$ 160.000 | R$ 319.214 | jan/2028 | 18 | R$ 835.497 |
| R$ 180.000 | R$ 339.214 | dez/2027 | 17 | R$ 875.481 |
| R$ 200.000 | R$ 359.214 | nov/2027 | 16 | R$ 910.146 |
| R$ 240.000 | R$ 399.214 | set/2027 | 14 | R$ 968.656 |
| R$ 280.000 | R$ 439.214 | ago/2027 | 13 | R$ 1.016.206 |
| R$ 350.000 | R$ 509.214 | jun/2027 | 11 | R$ 1.078.798 |

**Retornos decrescentes:** os primeiros R$ 40k/mês compram 4 meses; de R$ 150k para R$ 180k, R$ 30k compram 1 mês. A faixa de R$ 120k–150k é onde o dinheiro rende mais em velocidade.

### Modo "teto de saída"

Alternativa ao valor fixo: fixar o desembolso mensal total (parcelas + amortização) e deixar a amortização crescer sozinha conforme os contratos morrem. Com teto de R$ 239.213,54: quita em **jul/2028**, economia **R$ 603.920**, pico R$ 242.435. Nos 21 primeiros meses a amortização fica em ~R$ 80k; só nos 3 últimos ela sobe (R$ 126k, R$ 156k, R$ 113k), porque a parcela já caiu.

---

## 5. Custo de oportunidade

Cada real amortizado rende **exatamente a taxa do contrato**: 1,42% a 1,85% a.m. = **18,4% a 24,6% ao ano**, líquido e sem risco. Amortizar ganha de qualquer aplicação financeira. A comparação relevante é contra reinvestir na operação (quarta unidade, equipamento) — se algo render acima de ~25% a.a., aquele dinheiro rende mais lá.

---

## 6. Decisão de arquitetura: o simulador não depende do DRE

O motor `src/lib/finance/amortizacaoSim.ts` **já é puro** — recebe contratos, parcelas, mês base e valor de amortização. Nenhum dado de faturamento ou resultado entra ali.

O erro estava na **localização**: os controles viviam dentro do card "Projeção de fluxo de caixa" em `projecao.tsx`, que roda sobre `avgReceita`/`avgDespesaOp` (média dos últimos 6 meses do DRE). Isso contaminava a percepção — e contaminava de fato o gráfico de saldo de caixa, que faz `saldo += resultado − amortização`.

**Regra estabelecida (11/08/2026, decisão do Gustavo):**

- **Simulador de amortização** vive em Cadastros > Financiamentos. Autossuficiente: parcelas + amortização. Funciona com o DRE completamente vazio.
- **Projeção de caixa** continua na Projeção, consome o resultado do simulador, e é explicitamente marcada como dependente de meses fechados.

---

## 7. ⚠️ Limitação crítica dos dados

**Nenhum mês do DRE está devidamente preenchido** (confirmado pelo Gustavo em 11/08/2026). Junho/2026 tem 53 linhas em RDP e parecia fechado, mas não está.

Consequências:

- Qualquer análise de viabilidade ("você aguenta amortizar R$ X?") **não tem base**. Toda conclusão anterior sobre sobra de caixa, resultado da unidade ou capacidade de pagamento foi retirada.
- A tela de Projeção projeta com médias falsas.
- O Orion responde perguntas de DRE com números incompletos e com segurança — risco real, porque ele vai ficar na frente dos sócios. Foi pedido um aviso automático de mês incompleto.
- **Aricanduva e Taipas não têm nenhum financiamento nem lançamento financeiro cadastrado.** Toda a análise enxerga um terço da operação.

O que **não** é afetado: tudo neste documento sobre prazos, economias e critérios. Vem dos contratos do Santander, conferidos.

