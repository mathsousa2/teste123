---
tipo: referencia
area: finance
---

# Planos da Rio das Pedras e a varredura de irregularidades

**23/08/2026** · tabela enviada pelo Gustavo + medição em julho/2026
**Corrigido em 24/08/2026** — o fecho da seção 5 e os itens 5 e 7 da seção 6
diziam que o cruzamento banco × EVO já bastava para a taxa efetiva. Não basta.
Ver `Taxas_Maquininha_Ponto_de_Partida`, seção 2.

## 1. A tabela vigente (Rio das Pedras)

| Plano | Preço | Cobrança | Fidelidade | Acesso |
|---|---|---|---|---|
| START Recorrente **Mensal** | R$ 139,00 | mensal recorrente, **cartão de crédito** | nenhuma | só a unidade de cadastro |
| PLUS Recorrente **Mensal** | R$ 179,00 | mensal recorrente, **cartão de crédito** | nenhuma | todas as convencionais, exceto premium |
| START Recorrente **Anual** | R$ 129,00 | recorrente | 12 meses | só a unidade de cadastro |
| PLUS Recorrente **Anual** | R$ 159,00 | recorrente | 12 meses | todas as convencionais, exceto premium |
| AVULSO | R$ 40,00 | à vista | — | um acesso, no dia e horário da compra |
| MENSAL | R$ 209,00 | à vista | — | 30 dias, sem renovação automática |

Nenhum tem taxa de adesão. **O preço do plano é fixo** — o que varia é a campanha
comercial, que precisa de cadastro próprio (ver `Arquitetura_Conciliacao_e_Auditoria`).

**Faltam, e são insumos nomeados que dependem do Gustavo:**

- os planos restantes da RDP e os **métodos de pagamento permitidos por plano**;
- a **tabela de planos de Aricanduva** e a **de Taipas** — hoje não existe nenhuma
  das duas no projeto, e as duas unidades ainda estão com `evo_branch_id` nulo;
- a **lista das campanhas de junho/2026**, que é o que explica os 94 recebíveis
  fora de tabela medidos em julho.

## 2. A dispersão de julho estava quase toda explicada

Medido em 1.732 recebíveis da RDP:

| Valor | Pagantes | O que é |
|---|---|---|
| 129,00 | 568 | START Anual |
| 139,00 | 305 | START Mensal |
| 159,00 | 157 | PLUS Anual |
| 179,00 | 54 | PLUS Mensal |
| 40,00 | 20+ | AVULSO |
| 209,00 | ~19 | MENSAL |

**Sobra o que não está na tabela: 89, 99, 69, 49 e 400** — cerca de 73
recebíveis. Esse é o balde real de "desconto desconhecido", muito menor do que
os ~120 que eu tinha estimado.

## 3. O 109 e o 149 NÃO são desconto — correção de uma suspeita minha

| Valor | Parcelas | Recebíveis | Pagantes | Parcela corrente | Total no mês |
|---|---|---|---|---|---|
| 109,00 | 12x | 130 | 129 | **7 a 12** | R$ 14.170 |
| 149,00 | 12x | 16 | 16 | **7 a 12** | R$ 2.384 |

Parcela corrente entre 7 e 12 de 12 significa vendas feitas entre **agosto/2025 e
janeiro/2026**. É a **safra anterior do plano anual, vendida parcelada no cartão**
em vez de recorrente — não é desconto caso a caso.

**Consequência para a projeção, não só para a conferência:** essa coorte fecha a
última parcela em **dezembro/2026**. São **R$ 16.554/mês** que se extinguem
progressivamente até lá, e nada os repõe automaticamente.

O `64,50` também não era meio desconto: são 2 recebíveis de 64,50 com
`installment_total = 2`, somando exatamente R$ 129,00 — o anual dividido em 2x.

## 4. O que o Gustavo suspeitava está lá, e dá para contar

Regra da tabela: START e PLUS recorrentes são **cobrança mensal recorrente via
cartão de crédito**. Julho/2026, RDP, cobranças que fogem disso:

| Plano | Valor | Método usado | Recebíveis | Total |
|---|---|---|---|---|
| START Anual | 129 | Débito | 7 | 903,00 |
| PLUS Anual | 159 | Depósito/PIX | 6 | 954,00 |
| START Anual | 129 | Depósito/PIX | 6 | 774,00 |
| PLUS Anual | 159 | Débito | 5 | 795,00 |
| START Mensal | 139 | Depósito/PIX | 4 | 556,00 |
| START Mensal | 139 | Débito | 3 | 417,00 |
| PLUS Mensal | 179 | Débito | 2 | 358,00 |
| START Mensal | 139 | Sales credit | 1 | 139,00 |
| **Total** | | | **34** | **R$ 4.896,00** |

34 cobranças num mês. Não é erro de digitação isolado, é prática.

Nota sobre o **Sales credit de R$ 139,00**: além de ser método irregular, ele
**não é dinheiro** — é crédito interno concedido ao aluno. Numa conferência de
"vendido × recebido" ele tem de ser **excluído do lado do EVO**, senão aparece
eternamente como venda sem crédito no banco. Ver `Auditoria_Escopo_e_Medicoes_2026-08-24`.

## 5. O que o dado do EVO tem — e o que não tem

Os 43 campos de `raw`, conferidos:

**Tem, e é útil e novo:** `nsu`, `tid`, `authorization`, `logTef`,
`transactionToken` — identificadores da transação de cartão; `cancellationDate` e
`cancellationDescription`; `cpfResponsible`, `idMemberResponsible`,
`idMemberPayer`, `idProspectPayer`; `chargeDate`, `saleDate`, `updateDate`;
`creditDetails`, `invoiceDetails`.

**Dois avisos medidos:**

- `conciliated` vem **nulo nos 1.732 registros**. O campo de conciliação do
  próprio EVO não está em uso — não dá para se apoiar nele.
- **Não existe campo de vendedor ou funcionário.** `idBranchMember` é o vínculo
  do aluno com a unidade, não quem fez a venda. Portanto **"quem autorizou o
  desconto" não sai deste endpoint** — precisaria do endpoint de venda ou do
  contrato.

**O requisito afirmativo que decorre disso:** o endpoint de venda que vamos pedir
à W12 tem de trazer **a data da venda e o consultor**. `saleDate` já vem no
recebível; o consultor não vem de lugar nenhum hoje, e sem ele a auditoria de
desconto irregular aponta o desvio mas não aponta quem autorizou.

**Sobre o `nsu` — corrigido em 24/08.** O extrato do Santander agrega a GetNet por
bandeira e por dia (`documento` = 771882 em todas as linhas de cartão). O NSU só
vira chave de casamento transação a transação **se** entrar o Extrato Eletrônico
da GetNet. Eu escrevia aqui que, sem ele, "o cruzamento é por bandeira × data de
liquidação × soma — que já basta para a taxa efetiva". **Não basta**: foi medido e
dá Elo a 12,7%, débito com taxa negativa e desvio-padrão de 26 pontos percentuais
no melhor deslocamento de dia. A causa é o descasamento entre data da venda e data
da liquidação (débito D+1, crédito à vista D+30, parcelado espalhado por meses),
somado ao fato de só julho estar completo no EVO.

## 6. A varredura proposta

Cada item é uma conferência computável. Marcado o que já dá para rodar hoje.

### Preço e produto

1. **Preço fora da tabela vigente** — por unidade e por vigência. *Hoje: sim,
   assim que a tabela virar cadastro.*
2. **Plano recorrente cobrado fora do cartão de crédito** — o item 4 acima.
   *Hoje: sim.* Falta só o cadastro dizer o método permitido por plano.
3. **Plano recorrente vendido parcelado** (`installment_total > 1` onde a regra é
   recorrente). *Hoje: sim.*
4. **Receita que deixou de entrar** — diferença entre o cobrado e a tabela,
   somada por mês e por faixa de desconto. *Hoje: sim.*

### Recebimento

5. **Recebível do EVO sem crédito correspondente no banco.** *Corrigido em 24/08 —
   depende do canal:*
   - **Canal direto** (PIX, depósito, dinheiro, boleto): *sim, roda hoje, e já
     rodou.* Julho/2026: 48 recebíveis não-cartão, **46 com correspondência exata
     no banco** (mesmo valor, janela de ±2 dias). Ver
     `Auditoria_Escopo_e_Medicoes_2026-08-24`.
   - **Cartão**: *não roda ainda.* O crédito da GetNet vem agregado por bandeira e
     dia, e a liquidação não é do mesmo dia da venda. Precisa do Extrato
     Eletrônico da GetNet ou da carga histórica do EVO.
6. **Crédito no banco sem recebível no EVO** — dinheiro entrando de fonte não
   registrada no sistema. *Hoje: sim, e já apontou R$ 2.768,80 de PIX em julho.*
7. **Taxa efetiva × tabela do contrato**, por bandeira e faixa de parcelamento,
   com a diferença em reais. *Bloqueado por dois insumos, não um: a tabela do
   contrato GetNet **e** o Extrato Eletrônico da GetNet. O cruzamento com o
   extrato bancário sozinho não produz a taxa.*

### Comportamento

8. **Avulso repetido** — mesmo pagante com vários R$ 40 no mês. É receita menor
   que um plano e é sinal de acesso recorrente sem matrícula. *Hoje: sim.*
9. **Cobrança duplicada** — mesmo pagante, mesmo valor, mesmo dia. *Hoje: sim.*
10. **Titular pagando por vários** — separar *pagante* de *aluno* antes de
    qualquer contagem per capita. Em julho foram 1.446 cobranças para ~1.128
    pagantes. *Hoje: sim.*
11. **Cancelamento e estorno** — `cancellationDate` preenchido em recebível que
    continuou contando como receita. *Julho: zero. Vale monitorar.*

## 7. O que isto exige do cadastro de planos

Para os itens 1, 2 e 3 saírem do improviso, o cadastro de plano precisa de mais
do que preço. Por unidade e **versionado por vigência**, como despesa fixa:

- nome do plano e preço
- **métodos de pagamento permitidos** (crédito, débito, PIX, dinheiro, boleto)
- **parcelamento permitido** (recorrente, à vista, até N parcelas)
- período de vigência

Sem os dois campos do meio, "irregular" continua sendo opinião. Com eles, vira
uma consulta.

