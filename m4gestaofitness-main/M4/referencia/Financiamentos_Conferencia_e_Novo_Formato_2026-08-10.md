---
tipo: referencia
area: finance
---

# FGI 2 Milhões — leitura do Documento Descritivo (emissão 05/08/2026)

Conferência feita em 12/08/2026 sobre o PDF do Santander, contrato
`00330001300000061330`, titular **INDUSTRIA E COMERCIO DE PANIFICACAO ROSA**,
atribuído à unidade **Rio das Pedras** (selo "Titular ≠ unidade").

## O que o documento diz

| | |
|---|---|
| Valor liberado | R$ 2.000.000,00 |
| IOF (financiado) | R$ 68.583,25 |
| TAC (financiado) | R$ 5.900,00 |
| **Valor financiado** | **R$ 2.074.483,25** |
| Juros ajuste carência | R$ 178.725,57 |
| Taxa de juros | 1,42% a.m. · 18,44% a.a. |
| CET | 1,58% a.m. · 20,95% a.a. |
| Saldo devedor (05/08/2026) | R$ 2.094.679,65 |
| Prazo | 48 meses · último vencimento 17/10/2029 |

Liberado + IOF + TAC = financiado, ao centavo.

## Carência: 6 meses, e é isso que explica o saldo "estranho"

Parcelas 1 a 6 (nov/2025 a abr/2026) têm **amortização R$ 0,00** — são 100%
encargos remuneratórios: 30.446,76 · 29.457,66 · 30.446,76 · 30.446,76 ·
27.480,87 · 30.446,76.

Por isso o saldo devedor hoje (R$ 2.094.679,65) ainda está **acima do valor
financiado** mesmo com 9 parcelas pagas. Os R$ 178.725,57 de "juros ajuste
carência" são exatamente esse pedaço capitalizado.

Da parcela 7 em diante a parcela é R$ 66.193,32 — maior que uma Price teórica
porque amortiza 48 parcelas em 42 meses úteis, **não** porque a taxa seja maior.

## Custo efetivo — modelo validado contra o próprio banco

Fluxo real do documento (6 parcelas de carência + 42 de R$ 66.193,32):

| Cenário | Custo efetivo |
|---|---|
| Recebendo os R$ 2,0 mi | **1,599% a.m.** |
| Recebendo R$ 1,7 mi, com R$ 300 mil devolvidos no fim | **2,030% a.m.** |

O primeiro reproduz o **CET de 1,58%** declarado no documento — é a prova de que
o modelo está certo. Logo o segundo também é confiável.

## Taxa de quitação antecipada: 1,12% a 1,15% a.m.

A coluna "Saldo Atual" traz o valor presente de cada parcela, e a razão entre
saldos consecutivos dá a taxa com que o banco desconta:

- parcelas 10/11 → **1,146% a.m.**
- parcelas 47/48 → **1,122% a.m.**

E a soma da coluna fecha com o saldo devedor: **R$ 2.094.679,65**. As 39
parcelas restantes somam R$ 2.581.539,48 — a diferença, **R$ 486.859,83**, é o
juro futuro embutido.

**Consequência estratégica:** amortizar este contrato rende ~1,13% ao mês, não
1,42%. É o mesmo padrão dos outros FGI (descontam *abaixo* da taxa registrada),
ao contrário dos CDCs (que descontam *acima*).

> **Este é, ao mesmo tempo, o contrato mais caro de carregar e o menos
> vantajoso de amortizar.** As duas coisas juntas são raras e merecem análise
> própria antes de definir a ordem de ataque.

## A mora de R$ 47,24 — resolvida

A parcela 9 foi liquidada em ~18 fragmentos em 17/07/2026, e um último
fragmento caiu em **20/07/2026** — três dias após o vencimento. Esse fragmento
carregou R$ 47,24 de encargo moratório. É a única mora dos 8 contratos, em 103
parcelas pagas e R$ 1,72 milhão desembolsado.

## A capitalização de R$ 300.000 NÃO está neste documento

O dono relatou R$ 300.000 retidos, resgatáveis na liquidação. **O documento não
menciona nada disso** — nem no valor liberado, nem em linha separada.

Provavelmente é instrumento à parte: CDB dado em garantia, aplicação vinculada
ou valor bloqueado em conta. **Confirmar onde está registrado antes de cadastrar
no Finance**, porque muda o que se lança e o que a contabilidade concilia.

Também confirmar com o banco: na quitação antecipada, os R$ 300 mil são
**devolvidos** ou **abatidos** do valor de quitação? Se forem abatidos, o valor
a pagar é R$ 300 mil menor — e é assim que precisa entrar no simulador.

## Modelagem no simulador (já construída, campo zerado)

A capitalização entra como **entrada de caixa no mês da liquidação, nos dois
cenários** — com plano e sem plano. Ela **não é ganho, é antecipação**: volta de
qualquer jeito, em out/2029 se o contrato correr até o fim.

Valor da antecipação, num plano que quita em jul/2028 (15 meses antes):
**≈ R$ 55,6 mil** pela taxa implícita, R$ 70,7 mil pela declarada. Nunca os
R$ 300 mil inteiros.

Nunca somar à linha "economia" — economia é juro que deixou de correr.

