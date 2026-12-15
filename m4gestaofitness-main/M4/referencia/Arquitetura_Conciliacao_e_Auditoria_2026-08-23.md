---
tipo: referencia
area: finance
---

# Estrutura recomendada: conciliação, cadastros comerciais e auditoria

**23/08/2026** · resposta à pergunta "duas telas? qual estrutura você recomenda?"

## A resposta curta

Não são duas telas. São **duas telas e um cadastro** — e a segunda tela **não**
cruza tudo num painel só.

| Onde | O que faz | Quando se usa | Escreve no DRE? |
|---|---|---|---|
| **Conciliação** (aba própria) | fila do extrato → linha do DRE | todo dia, ~12 decisões | **sim — é a única que escreve** |
| **Cadastros → Comercial** | planos, campanhas, adquirentes e taxas | quando muda preço ou entra campanha | não |
| **Auditoria** (aba própria) | cartões de exceção + relatório de taxas | uma vez por mês | **não — só aponta** |

## Por que não uma tela que cruza tudo

A tentação é montar um painel EVO × banco × maquininha × planos. O problema não é
técnico, é de uso: **um painel que responde tudo não gera ação nenhuma.** Cada
achado tem dono e desfecho diferentes:

- *plano cobrado no débito* → conversa com o gerente da unidade
- *preço fora de tabela e fora de campanha* → conversa com quem vendeu
- *recebível sem crédito no banco* → abre chamado no adquirente
- *taxa efetiva acima do contrato* → renegocia com a GetNet

São quatro conversas, com quatro pessoas, em quatro prazos. Numa tela só, viram
uma parede de números que ninguém age em cima.

O desenho que funciona é **uma tela de exceções com cartões**: cada conferência é
um cartão com "N exceções" e um clique abre a lista. Vermelho é o que precisa de
alguém. O relatório de taxas é um desses cartões — abre no detalhe por bandeira.

## A espinha: um join, não dois

As duas telas precisam do mesmo cruzamento — recebível do EVO contra crédito do
banco, por bandeira e data de liquidação. **Esse join mora no banco, uma vez
só**, como função. As telas leem dele.

Duplicar esse cálculo em dois lugares é o começo de duas telas discordarem sobre
o mesmo mês, e aí ninguém confia em nenhuma.

## A regra que separa as duas

**A conciliação escreve. A auditoria acusa.**

Se as duas escrevessem no DRE, o mesmo número teria dois donos e a origem viraria
adivinhação. A auditoria é read-only por definição: ela produz uma lista de
coisas para investigar, e a correção — quando existir — volta pela conciliação ou
pelo cadastro.

## A cadeia, na ordem em que a pergunta é feita

Para cada recebível do EVO:

1. **Qual plano ou campanha explica esse valor?** → cadastro de planos + campanhas
2. **O método de pagamento bate com a regra do plano?** → cadastro de métodos permitidos
3. **O crédito correspondente chegou no banco?** → join EVO × extrato
4. **A taxa descontada bate com o contrato?** → cadastro de taxas do adquirente

Quatro perguntas, um join. "Planos vendidos" não é uma fonte — é o **resultado**
de responder a pergunta 1.

## Ordem de construção, com as dependências reais

| # | O quê | Depende de | Status |
|---|---|---|---|
| 1 | Conciliação v1 | — | **feito**, falta publicar |
| 2 | Preview do DRE na conciliação | 1 | próxima mensagem |
| 3 | Ligar conciliação no DRE (`combineEntries`) | 2 rodando com dado real | depois |
| 4 | Cadastro de **planos** (preço, métodos, parcelamento, vigência) | tabela de planos das 3 unidades | falta o Gustavo |
| 5 | Cadastro de **campanhas** (nome, período de **venda**, preço, planos) | lista das campanhas | falta o Gustavo |
| 6 | **Carga histórica do EVO** | — | a construir (só julho está completo) |
| 7 | **Auditoria** — cartões de exceção | 4, 5, 6 | depois |
| 8 | Cadastro de **adquirente + taxas do contrato** | tabela do contrato GetNet | falta o Gustavo |
| 9 | **Relatório de taxas** (cartão dentro da Auditoria) | 6, 8 | depois |

Nada de 7 a 9 sai do papel sem 4, 5, 6 e 8. Três desses quatro dependem de
informação que só o Gustavo tem.

## O detalhe de vigência que muda tudo

**Plano** versiona como despesa fixa: a vigência vale pelo **mês da competência**.

**Campanha versiona pela data da VENDA, e o preço persiste.** Quem comprou a
R$ 89 na campanha de junho continua pagando R$ 89 em julho, agosto e pelo resto
do contrato. Medido: 94 das ~105 vendas fora de tabela em julho foram fechadas em
**junho/2026**.

Aplicar a semântica de despesa fixa aqui marcaria esses 94 alunos como
irregulares todo mês pelos próximos doze. A varredura viraria ruído e ninguém
olharia mais.

## O que a Auditoria mostra (primeira versão)

Cartões, cada um com contagem e lista:

**Comercial** — preço fora de tabela e fora de campanha · plano cobrado em método
não permitido · plano recorrente vendido parcelado · receita que deixou de entrar
(diferença contra a tabela, em R$)

**Recebimento** — recebível do EVO sem crédito no banco · crédito no banco sem
recebível no EVO · **taxa efetiva × contrato**, por bandeira e parcelamento

**Comportamento** — avulso repetido pelo mesmo pagante · cobrança duplicada ·
cancelamento que continuou contando como receita

## Onde os cadastros comerciais moram

Dentro de **Cadastros**, que já é uma aba do app. Não merecem aba própria: são
dado de referência, mexidos quando muda preço ou entra campanha — não trabalho
diário. Três seções: Planos, Campanhas, Adquirentes e taxas. Todas por unidade e
versionadas.

