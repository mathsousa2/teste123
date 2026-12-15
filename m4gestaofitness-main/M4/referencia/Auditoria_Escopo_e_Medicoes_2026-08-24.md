---
tipo: referencia
area: finance
---

# Auditoria — escopo escolhido e as medições que faltavam anotar

**24/08/2026.** Escrito depois de conferir o que estava e o que não estava
registrado. Cinco coisas conversadas nunca tinham entrado em documento nenhum, e
duas afirmações antigas estavam invertidas. As duas inversões foram corrigidas em
`Taxas_Maquininha_Ponto_de_Partida` (seção 2) e `Planos_RDP_e_Varredura`
(seção 5 e seção 6, itens 5 e 7). O que falta está aqui.

## 1. O escopo que o Gustavo escolheu

Palavras dele:

> *"não quero tratar (quem paga e não vem) agora, quero focar em tudo que eu
> tenho que ter para auditar onde posso ser enganado/roubado. meu foco é onde tá
> sendo pago de maneira errada com método de pagamento inválido, de vendas que
> não estão sendo recebidas (esse é um dos principais se não o principal),
> vendas irregulares"*

### Fica de fora agora

**Quem paga e não vem.** A auditoria **Acesso × Contrato** continua desenhada em
`Auditorias_Familia_e_Nomes` e continua válida, mas **não é desta rodada**. Ela
responde a risco de cancelamento, que é gestão de carteira; a rodada atual
responde a dinheiro que sai errado ou não entra. São perguntas diferentes e
competem pelo mesmo tempo.

Isto é uma decisão, não um esquecimento. Quem retomar o assunto não deve
reintroduzir Acesso × Contrato sem falar com o Gustavo primeiro.

### Fica dentro, nesta ordem

1. **Vendas que não estão sendo recebidas** — *"um dos principais se não o
   principal"*. É a auditoria **Vendido × Recebido**.
2. **Método de pagamento inválido** — plano recorrente cobrado no débito, no PIX,
   em dinheiro ou como crédito interno. Medido: 34 cobranças em julho, R$ 4.896,00
   (`Planos_RDP_e_Varredura` §4).
3. **Vendas irregulares** — preço fora da tabela vigente, desconto sem campanha
   que o justifique, parcelamento onde a regra é recorrente.

Atenção: esta ordem é do **Gustavo, por risco de fraude**. Não é a mesma da
ordem por exposição financeira registrada em `Auditorias_Familia_e_Nomes`
(Agregadores > Cartão > Direto). As duas convivem — a dele diz o que auditar
primeiro, a outra diz onde está o dinheiro.

## 2. Canal direto de julho/2026 — a medição que provou que funciona

Esta é a primeira vez que "Vendido × Recebido" rodou de ponta a ponta com dado
real dos dois lados. Rodou no canal direto, que é o único onde EVO e extrato
falam a mesma língua: valor exato, sem intermediário, sem prazo de liquidação.

**Universo:** julho/2026, Rio das Pedras, recebíveis **não-cartão** do EVO
(PIX, depósito, dinheiro, boleto) contra os créditos do extrato do Santander.

| | |
|---|---|
| Recebíveis não-cartão no EVO | **48** |
| Com correspondência exata no banco | **46** |
| Critério de casamento | mesmo valor, janela de **±2 dias** |
| Exceções | **2** |

**As duas exceções, e o que cada uma significa:**

1. **R$ 139,00 — "Crédito de venda" (Sales credit).** Não é dinheiro. É crédito
   interno concedido ao aluno, e por isso nunca vai aparecer no extrato. **Tem de
   ser excluído do lado do EVO** na conferência, senão vira falso positivo todo
   mês. (É o mesmo lançamento que aparece em `Planos_RDP_e_Varredura` §4 como
   método irregular — as duas leituras são verdadeiras ao mesmo tempo.)
2. **R$ 129,00 — PIX registrado no EVO em 18/07, venda fechada em 12/06, sem
   crédito correspondente no banco.** Esta é a única sobra real. Um plano START
   Anual cobrado e registrado como recebido, sem dinheiro entrando. É exatamente
   o caso que a auditoria existe para achar.

**Leitura:** 46 de 48 batendo no centavo mostra que o método funciona e que a
janela de ±2 dias é suficiente. Com um universo desse tamanho, uma exceção real é
achável a olho; o valor da automação aparece quando o cartão entrar, com 1.684
recebíveis por mês.

## 3. O PIX que não fecha — R$ 2.768,80 em julho

Do outro lado da mesma conferência (item 6 da varredura: crédito no banco sem
recebível no EVO):

| | |
|---|---|
| PIX recebido no extrato do Santander, julho/2026 | **R$ 9.250,80** |
| PIX registrado como recebível no EVO, julho/2026 | **R$ 6.482,00** |
| **Diferença sem explicação** | **R$ 2.768,80** |

Isso fecha a pergunta *"Cadê o PIX?"* que ficou aberta em
`EVO_API_Inventario_2026-08-20.md` — ela não está mais aberta, está medida.
Dinheiro entrou na conta e não tem venda correspondente no sistema. Pode ser
receita legítima fora do EVO (aluguel de armário, venda de produto lançada em
outro lugar, transferência de sócio), pode ser venda que ninguém registrou. Não dá
para dizer qual sem a lista nominal, e a lista nominal exige cuidado: o extrato
carrega nome completo e CPF.

**É o número que justifica a auditoria inteira.** R$ 2.768,80 num mês, numa
unidade, num único meio de pagamento.

## 4. Agregadores — de onde saem os R$ 11,10 e os R$ 11,71

O contrato é por plano e por check-in, com teto de check-ins pagos. O valor por
check-in nunca foi informado por nenhum dos dois agregadores — foi **deduzido**,
dividindo o repasse do mês pelo número de check-ins do mês:

| Agregador | Repasse jun/2026 (RDP) | Check-ins jun/2026 | Valor por check-in |
|---|---|---|---|
| GymPass / Wellhub | R$ 129.867,22 | 11.698 (`kpi_checkins_gp`) | **R$ 11,10** |
| TotalPass | R$ 128.648,76 | 10.982 (`kpi_checkins_tp`) | **R$ 11,71** |

**O que este número é e o que não é.** É a média implícita do mês. **Não é** a
tabela do contrato: se existe teto de check-ins por usuário, os check-ins acima do
teto valem R$ 0 e puxam a média para baixo — ou seja, o valor real por check-in
pago é **maior** que R$ 11,10 e R$ 11,71. E se houver mais de um plano por
agregador (TP1, TP1+, TP2, TP3), a média mistura planos de preços diferentes.

Serve para uma coisa só, e serve bem: **dar ordem de grandeza e detectar
mudança**. Se num mês a média cair de 11,10 para 9,80 sem que o mix de planos
mude, alguma coisa mudou no repasse e ninguém avisou.

Para virar auditoria de verdade precisa do cadastro por plano — agregador, plano,
valor por check-in, teto, vigência, unidade — que está desenhado em
`Agregadores_API_e_Modelo_de_Repasse_2026-08-23.md` e depende das respostas da
TotalPass.

## 5. Endpoints do EVO — o pedido completo à W12

`EVO_API_Inventario_2026-08-20.md` registra a ordem do pedido
(`payables`+`entries` → `members` → catracas → `sales`+`membership`). Faltava um
item e falta um requisito:

- **`/employees` tem de ir junto com `/sales`.** Sem ele a venda chega sem
  consultor, e a auditoria de desconto irregular aponta o desvio sem apontar quem
  autorizou. Hoje `/employees` só aparece na lista dos doze endpoints que
  responderam **403**.
- **O endpoint de venda tem de trazer data da venda e consultor.** `saleDate` já
  vem no recebível; o consultor não vem de lugar nenhum. Palavras do Gustavo:
  *"na venda é interessante que apareça o dia da venda, e consultor também"* — e
  ele já disse que resolve o acesso se a chave não tiver permissão.

Resumo do pedido: **catraca, alunos, vendas** (com `/employees` junto), mais
`payables` e `entries`. `receivables` já responde 200 e é o único que responde.

## 6. Insumos que dependem do Gustavo — lista nominal

Estavam registrados de forma genérica ("a tabela de planos das 3 unidades", "a
lista das campanhas"). Nominalmente:

| Insumo | Estado |
|---|---|
| Planos restantes da **Rio das Pedras** + métodos permitidos por plano | falta |
| Tabela de planos da **Aricanduva** | falta — unidade com `evo_branch_id` nulo |
| Tabela de planos da **Taipas** | falta — unidade com `evo_branch_id` nulo |
| **Campanhas de junho/2026** | falta — é o que explica os 94 recebíveis fora de tabela em julho |
| Tabela de taxas do contrato **GetNet** | falta |
| **Extrato Eletrônico da GetNet** (EDI) | falta pedir — virou caminho principal |
| Respostas das 5 perguntas ao **gerente** | falta |
| Respostas das 5 perguntas à **TotalPass** | falta |
| Endpoints do EVO (catraca, alunos, vendas, `/employees`) | falta pedir à W12 |

## 7. Próxima construção

**Carga histórica do EVO.** É o único front que não depende de ninguém de fora:
`/receivables` já responde 200, e o mesmo mecanismo de janela que puxou o extrato
do Santander serve aqui. Sem ela, só julho está completo — e sem meses anteriores
não existe a coorte de venda que gerou o crédito de cartão do mês, que é
justamente o que derrubou o cruzamento de taxa.

