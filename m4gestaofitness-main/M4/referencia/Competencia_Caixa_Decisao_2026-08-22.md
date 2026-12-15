---
tipo: referencia
area: finance
---

# Competência × caixa — decidido em 22/08/2026

## A pergunta dissolveu no financiamento

Eu perguntei se uma parcela que vence 31/08 e é debitada 01/09 pertence a agosto
ou a setembro. **A pergunta estava mal feita**, e a correção do Gustavo mostra por
quê:

> "na verdade o banco não debitou da nossa conta, debitou da conta do titular do
> financiamento; a transferência que fizemos da Rio das Pedras para o titular é
> para pagar o que já foi debitado mas pertence à RDP."

São **dois eventos**, não um:

1. o banco debita a parcela na conta do **titular**, no vencimento — isso não
   aparece no extrato da RDP;
2. a RDP transfere para o titular para reembolsar — **isso** é o que aparece no
   extrato.

Das 8 parcelas vigentes em agosto, **7 são reembolso** (ACADEMIA ARICANDUVA,
PANIFICAÇÃO ROSA, ACADEMIA X 4) e só **CDC Life Fitness** — titular ACADEMIA RIO
DAS PEDRAS — é debitada na conta da própria RDP. Foi por isso que a validação
cruzada de 21/08 funcionou tão bem naquele caso: era débito de verdade.

## Como o reembolso é feito (confirmado pelo financeiro, 22/08)

> "pagamento é feito sempre no dia do vencimento e sempre o valor integral do
> contrato. então são transações diferentes, uma por contrato."

Isso elimina os cenários que eu tinha levantado: não existe PIX único cobrindo
vários contratos, não existe valor redondo com sobra, não existe pagamento
adiantado ou atrasado por hábito. **Uma transferência por contrato, no dia, pelo
valor cheio.**

## Decisão

| O que | Regra | Por quê |
|---|---|---|
| **Financiamento** | **Competência** — a parcela entra no mês do vencimento, pelo cronograma | o evento de caixa na RDP é reembolso, não a parcela |
| **Despesa comum** | **Caixa** — entra no mês em que o dinheiro saiu | resposta do Gustavo; o extrato é a fonte natural |

> **O que a RDP paga direto vai por caixa. O que é debitado de terceiro e depois
> reembolsado vai por competência, pelo cronograma.**

## O que a confirmação mudou na tela

- **A data virou sinal.** O casamento era só por valor. Agora valor **e** dia do
  vencimento confirmam, e a data desempata quando dois contratos têm valores
  parecidos. A sugestão diz qual dos dois casos é: *"valor e dia do vencimento
  batem"* ou *"valor bate, dia não é o do vencimento"*.
- **Divergência virou notícia.** Se o pagamento é sempre o valor integral no dia,
  qualquer diferença significa alguma coisa: cronograma desatualizado, juros, ou
  pagamento fora do combinado.
- **"Marcar vários" continua, como saída de exceção** — acerto, atraso, correção.
  A tela não lidera por ele.

## A tela só afirma ausência dentro da janela que leu

Regra nova, e vale para o sistema todo: dizer *"esta parcela venceu e não foi
paga"* num dia que o extrato não cobre seria inventar. O painel de parcelas
mostra qual pedaço foi lido (`extrato lido: 17 a 21 de agosto`) e classifica cada
parcela em quatro estados:

| Estado | Quando |
|---|---|
| **pago** | já conciliada |
| **pagamento na fila, falta conciliar** | existe um pendente com o valor e o dia certos |
| **venceu e não achei reembolso** | venceu dentro da janela lida e não há nada |
| **fora da janela lida** | o extrato não cobre o dia do vencimento |

Com os 5 dias que existem hoje: 6 fora da janela, 2 com pagamento na fila,
**zero acusações**. Depois da carga histórica esse painel vira um check mensal
de verdade.

## Achado para conferir na carga histórica

CDC Aricanduva 370K: cronograma diz **9.846,72**, banco pagou **9.846,76**. Se o
pagamento é sempre o valor integral do contrato, os 4 centavos não são do
pagamento — são do **nosso cronograma**, que está 4 centavos fora do contrato
real. Em 60 parcelas dá R$ 2,40, irrelevante em dinheiro, mas indica que a tabela
foi reconstruída/arredondada em vez de importada. Todas as parcelas desse
contrato vão mostrar a mesma diferença.

## Pendente

**O seletor mostra "parcelas vigentes no mês".** Com o pagamento sempre no dia do
vencimento, isso só quebra quando o vencimento cai em fim de semana ou feriado
na virada do mês (vence 31/08 num domingo → paga 01/09). Raro, mas vai
acontecer. O conserto é mostrar **parcelas em aberto** — de qualquer mês, com
etiqueta de origem — em vez de "parcelas do mês".

208 asserções na suíte, 28 testes embutidos na página.

