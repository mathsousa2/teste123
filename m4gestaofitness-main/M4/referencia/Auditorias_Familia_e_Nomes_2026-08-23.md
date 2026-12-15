---
tipo: referencia
area: finance
---

# A família de auditorias e como cada uma se chama

**23/08/2026** · resposta a "como se chamaria a auditoria do que foi vendido × o que caiu na conta?"
**Nota de 24/08:** o escopo da rodada atual foi decidido pelo Gustavo e **não é a
família inteira**. Ver `Auditoria_Escopo_e_Medicoes_2026-08-24`, seção 1 — em
especial a decisão de deixar **"quem paga e não vem" fora por enquanto**.

## O nome

**Vendido × Recebido.**

O termo de mercado é **conciliação de recebíveis** — é o que se compra pronto por
aí e o que o contador e o gerente do banco entendem. Mas dentro do app ele não
serve: **Conciliação** já é o nome da tela que leva o extrato para o DRE. Duas
telas chamadas conciliação, com donos e ritmos diferentes, viram confusão
permanente.

Então: **Conciliação** = extrato → DRE. **Vendido × Recebido** = o que a academia
vendeu contra o que entrou na conta.

## Não é uma auditoria, é uma família

O "recebido" chega por **três canais**, com **três contrapartes diferentes**, e
quando dá errado são três conversas distintas. Uma tela só não resolve.

| Auditoria | A pergunta | Fonte A | Fonte B | Com quem se briga |
|---|---|---|---|---|
| **Comercial** | vendemos certo? | planos + campanhas | recebíveis EVO | gerente da unidade |
| **Vendido × Recebido · Cartão** | o adquirente pagou o que devia? | recebíveis EVO | extrato (GetNet) | GetNet / Santander |
| **Vendido × Recebido · Agregadores** | Wellhub e TotalPass pagaram o que devia? | catraca (check-ins) | extrato (repasse por CNPJ) | Wellhub / TotalPass |
| **Vendido × Recebido · Direto** | o PIX e o dinheiro entraram? | recebíveis EVO | extrato | recepção |
| **Acesso × Contrato** | quem entra tem plano ativo? | catraca | planos ativos | recepção / gerente |
| **Despesa** | pagamos o que devíamos? | contratos e cadastros | extrato | fornecedor / franqueadora |

## O buraco maior está nos agregadores — medido

Os repasses de Wellhub e TotalPass, tirados do extrato:

| Mês | Wellhub / GymPass | TotalPass | Total |
|---|---|---|---|
| junho/2026 | 129.867,22 (15/06) | 128.648,76 (22/06) | **258.515,98** |
| julho/2026 | 118.219,54 (15/07) | 116.081,70 (20/07) | **234.301,24** |
| agosto/2026 | 130.087,82 (17/08) | 133.511,46 (20/08) | **263.599,28** |
| **3 meses** | **378.174,58** | **378.241,92** | **756.416,50** |

**R$ 756 mil em três meses, média de R$ 252 mil/mês — e nenhuma conferência.**

Para comparar: o cartão em julho foi R$ 223.762,97 de bruto vendido. **Os
agregadores movimentam mais que o cartão** e são o único canal onde não existe
absolutamente nada do nosso lado para comparar: eles não geram recebível no EVO
(`LINHAS_SEM_EVO = ["gympass","totalpass"]`), o único registro é o crédito no
extrato.

Os dois caíram cerca de 9% em julho e voltaram em agosto, quase em paralelo. Pode
ser férias. Pode ser outra coisa. **Sem check-in não há como saber** — e é
exatamente por isso que o endpoint da catraca importa: agregador paga por
check-in, e o check-in está na catraca.

Repasse por check-in deduzido de junho: **GymPass R$ 11,10** e **TotalPass
R$ 11,71**. A conta e as ressalvas estão em `Auditoria_Escopo_e_Medicoes_2026-08-24`,
seção 4.

## Exposição, por ordem

1. **Agregadores** — R$ 252 mil/mês, conferência zero. Depende de
   `/api/v2/accessControl/turnstiles`.
2. **Cartão** — R$ 224 mil/mês de bruto, taxa não verificada. Cada 0,1% de
   diferença vale ~R$ 108/mês só na RDP. Depende do Extrato Eletrônico da GetNet
   ou da carga histórica do EVO — **o cruzamento com o extrato bancário sozinho
   foi testado e não produz a taxa** (`Taxas_Maquininha_Ponto_de_Partida`, §2).
3. **Direto (PIX, dinheiro, boleto)** — volume menor, mas é o único canal onde
   uma pessoa consegue desviar dinheiro sozinha. **É também o único que já rodou
   de ponta a ponta:** julho, 46 de 48 batendo, e R$ 2.768,80 de PIX no banco sem
   venda correspondente no EVO.

**Esta ordem é por exposição financeira.** A ordem de trabalho pedida pelo
Gustavo é outra — vendas não recebidas, método inválido, venda irregular — e está
em `Auditoria_Escopo_e_Medicoes_2026-08-24`, seção 1. As duas convivem: uma diz
onde está o dinheiro, a outra diz o que ele quer auditar primeiro.

## Duas auditorias que não estavam na lista

**Acesso × Contrato.** Cruza catraca com plano ativo. Pega três coisas de uma vez:
quem entra sem plano, check-in de agregador que não foi faturado, e quem paga e
não vem (risco de cancelamento). Nenhuma delas aparece em qualquer relatório
financeiro.

> **Fora de escopo por enquanto (decisão do Gustavo, 23/08).** *"não quero tratar
> (quem paga e não vem) agora."* A auditoria continua desenhada e continua válida,
> mas não é desta rodada — ela responde a risco de cancelamento, e a rodada atual
> responde a dinheiro saindo errado ou não entrando. Não reintroduzir sem falar
> com ele.

**Royalties e Fundo de Propaganda.** As duas linhas são **percentual sobre o
faturamento**. Vale conferir se o que a franqueadora cobrou bate com o percentual
do contrato aplicado sobre o faturamento declarado — e se o faturamento declarado
bate com o que o DRE mostra. É a única auditoria da lista que olha para cima na
cadeia.

## "Uma geral"?

Não uma tela que soma tudo — isso é a parede de números de novo. O formato é uma
**capa**: uma linha por família, com o número de exceções e o valor em jogo, e um
clique entra na família. O "geral" vira índice, não amálgama.

```
Auditoria
├── Comercial                    6 exceções · R$ 25.850
├── Vendido × Recebido · Cartão  sem dados
├── Vendido × Recebido · Agreg.  sem dados · R$ 252k/mês sem conferência
├── Vendido × Recebido · Direto  2 exceções · R$ 2.897,80 em jul/2026
├── Acesso × Contrato            fora de escopo nesta rodada
└── Despesa                      —
```

