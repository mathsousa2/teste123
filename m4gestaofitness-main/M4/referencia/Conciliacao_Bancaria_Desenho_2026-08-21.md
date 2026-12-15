---
tipo: referencia
area: finance
---

# Conciliação bancária — desenho acordado (21/08/2026, 22h45)

> Conversa de fim de noite, depois do worker entrar em produção. O Gustavo
> corrigiu duas vezes o meu enquadramento, e o desenho abaixo é o dele.

---

## A ideia, na frase dele

> *"o banco 'mostra' e nós classificamos as despesas (exemplo: R$ 690 Realize →
> clico → seleciono a linha CONTABILIDADE)"*

O extrato não é relatório. É a **porta de entrada do DRE**: o banco mostra o que
saiu, a pessoa diz o que aquilo é, e a soma por linha vira o valor do mês.

Isso inverte a autoridade. Hoje alguém digita um número de memória ou da nota
fiscal. Depois, o número é derivado do que efetivamente saiu da conta, e a pessoa
confirma.

---

## Por que isso importa, medido no dado real

O DRE é uma **matriz de ~50 linhas fixas** por unidade/mês (`monthly_entries`:
`unit_id, year, month, row_id, value`), não um livro de lançamentos. Maio/2026 da
RDP tem 34 linhas preenchidas.

Duas falhas que só o banco enxerga:

**A linha existe e o valor está incompleto.** Maio: `energia` = R$ 17.400,09. Em
agosto o extrato mostra **dois** pagamentos de R$ 20.331,71 no mesmo dia
(`PAGAMENTO CONTA LUZ EM CANAIS` e `DEBITO AUT. CTA ENERGIA ELETRICA`). Quem
preencher agosto vai digitar uma fatura. O DRE fica com cara de certo e faltam
R$ 20 mil na realidade.

**Não existe linha nenhuma.** No extrato: TV a cabo (R$ 104), tarifas de PIX,
contabilidade (Realize, R$ 690), software, consultoria. Nada disso tem linha
própria — some dentro de `taxas` ou não aparece. Hoje existe `juridico` com
R$ 1.000, que não é contabilidade.

---

## Três pilhas, e a correção do Gustavo

1. **Já existe no DRE** → conciliar, não criar. O débito de R$ 4.393,18 do CDC
   Life Fitness já é conhecido pelo módulo de financiamentos; o banco confirma.
2. **Não existe e deveria** → classificar e lançar. É o fluxo do exemplo da
   Realize.
3. **Não é DRE** → só aplicações e resgates do CONTAMAX, que é a mesma empresa
   movendo o próprio dinheiro entre conta e aplicação.

**Correção dele, e eu estava errado:** os PIX da RDP para Aricanduva e X4 **não**
são pilha 3. *"Debita nas outras contas dos titulares da operação mas são verbas
que a RDP mesmo paga."* O débito cair na conta de outro titular é forma, não
substância — é despesa da RDP, pilha 1.

---

## Linha que não existe: o mecanismo já está pronto

Requisito dele: *"o que não existe nas linhas temos que ter a opção de incluir nos
grupos como extra."*

Já existe. `custom_rows` tem `unit_id, group_id, name, sort_order, anchor_row_id,
source_extra_id, active_until_year/month`. E há dois exemplos vivos, criados por
ele em 03/07:

```
Energia (ESTACIONAMENTO)   grupo ocup   ancorada em energia   R$ 489,61
Água (ESTACIONAMENTO)      grupo ocup   ancorada em agua      R$ 163,96
```

A tela de classificação só precisa oferecer "criar linha neste grupo"; a partir
daí é linha como qualquer outra, inclusive nos meses seguintes.

---

## Duas condições para não virar tarefa abandonada

**Tem que aprender.** Classificar "REALIZE SOLUCOES CONTABEIS" uma vez e o mês
seguinte já vir classificado. Das 77 linhas da semana, a maioria esmagadora é
repetição — GETNET, tarifa de PIX, CONTAMAX. Depois de um mês, a fila que sobra é
só o que é novo. Sem isso são ~77 cliques por semana e o hábito morre em três
meses.

**A conciliação propõe, a pessoa decide.** Se casar sozinha, casa errado em
silêncio. Os R$ 20.331,71 da Enel são o caso exato: duas linhas do banco para um
lançamento só — uma conciliação automática escolheria uma e esconderia a outra.

---

## O que isso torna urgente decidir

**Competência ou caixa**, por linha. Deixou de ser filosófico: é o que decide se
"somar o que saiu da conta" é a regra certa. Para tarifa, contabilidade e luz, é.
Para financiamento, **não** — a parcela já vem do contrato, e somar o débito
contaria duas vezes.

---

## Achado paralelo, para investigar com a cabeça fresca

A tela `/finance/lancamentos` de **maio/2026, Rio das Pedras**, mostra
**Faturamento R$ 0,00** com Vendas, GymPass e TotalPass zerados. O banco tem os
três: `vendas` 200.850,19 (atualizado 03/07), `gympass` 129.867,22 e `totalpass`
128.648,76 (ambos 30/06).

A despesa da mesma tela bate (183.479,04 de `monthly_entries` + 106.679,55 de
financiamentos = os R$ 290.158,59 exibidos), **então a tela está lendo o mês
certo** — pega as despesas e não pega as receitas. Pode ser cache de página. Se
não for, é um DRE mostrando déficit de 290 mil num mês que teve 459 mil de
receita. **Primeira coisa a olhar na próxima sessão.**

