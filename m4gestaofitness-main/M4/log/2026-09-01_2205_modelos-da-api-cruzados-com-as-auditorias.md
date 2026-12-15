---
data: 2026-09-01T22:05:00Z
titulo: Cruzei os modelos de resposta da API contra as sete auditorias — e a auditoria que eu disse estar bloqueada pela franqueadora tem uma porta que nunca sondamos
estado: PESQUISA; 59 escrito, nada aplicado
---

Pergunta do Gustavo: **"voce ja leu tudo que a api esta fornecendo e comparou com o que precisamos
para auditar?"**

**Não. E a pergunta expõe um buraco de método.**

#### O que eu tinha feito, e por que não bastava

Inventariei os **caminhos** — 124 no Swagger, 80 deles `GET` — e li o **modelo de resposta** de
quatro: check-in, venda, plano e recebível. Os 34 do catálogo foram escolhidos em **agosto**, antes
de sabermos o que cada auditoria precisa.

> ⭐ **Fui sempre na direção errada: de "quais endpoints existem" para "vamos sondar".** Nunca fiz o
> inverso — partir do que cada auditoria precisa e procurar quem fornece. **É a mesma família de
> erro do dia inteiro: inventariei as portas, não as salas.**

#### O método que faltava: procurar por CAMPO, não por caminho

Varri os modelos de resposta dos 80 `GET` procurando os campos de que as auditorias precisam —
cancelamento, comissão, congelamento, inadimplência, nota fiscal, imposto, desconto, cartão — e
marquei quais caminhos estão no catálogo e quais não.

#### ⭐⭐ O achado: `/api/v1/members/basic`

Aceita `take` e `skip`, e traz por aluno um array `memberships` com:

```
idMembership · idMemberMembership · valueNextMonth · originalValue · startDate · endDate ·
cancelDate · cancelCreationDate · membershipStatus · nextCharge · freezes ·
nextDateSuspension · loyaltyEndDate · idSale · saleDate
```

⭐ **É o mesmo conteúdo do `/api/v3/membermembership`** — o endpoint que dá **403 nas três
unidades** e por causa do qual a auditoria de preço da carteira inteira está registrada como
*"bloqueada, depende da franqueadora"* e virou o pedido de prioridade alta na mensagem para o TI.

**E `members/basic` nunca foi sondado.** Não está no catálogo. Não sabemos se responde.

⚠️ **Não é conclusão: pode dar 403 igual.** Mas hoje a frase "depende da franqueadora" está
apoiada em nunca termos tentado a outra porta.

> ⭐ **A lição: "bloqueado" precisa dizer bloqueado ONDE.** Eu tinha um endpoint com 403 e
> transformei isso em "a auditoria está bloqueada" — pulando a pergunta de se o mesmo dado sai por
> outro lugar. **Um 403 fecha um caminho, não um dado.**

#### Dois achados menores, na mesma varredura

- **`/api/v2/sales/{idSale}`** traz `removed`, `idEmployeeRemoval` e `removalDate` — **os campos de
  venda cancelada que voltam vazios na listagem**. Exige id, então não serve para varredura, mas
  serve para conferir caso a caso. Entra na lista de não-sondáveis.
- **`receivables.invoiceDetails`** vem dentro do detalhe da venda — nota fiscal sem depender do
  `/api/v2/invoices/get-invoices`, que dá 403.

#### O que fica de fora de propósito

Dos 46 `GET` fora do catálogo, **~35 não servem a nenhuma das sete auditorias**: `activities` (9),
`workout` (6), `appointment` (4), `prospects` (4), `parking`, `carts`, `pix/qr-code`, `states`,
`facial-photo`, `fitcoins`, `resetPassword`. **Sondar tudo gasta requisição do limite de 40/min e
enche a tela de linha que ninguém lê.** O catálogo vai de 34 para **38**, não para 80.

#### O 59

Junta as duas coisas: as quatro correções achadas na conferência de parâmetros (o
`receivables-conciliation` sem obrigatórios, e três `take` que mentem) e os quatro caminhos novos
— `members/basic`, `v2/webhook`, `pjbank-boletos` e `configuration/occupation`.

**O aceite é uma pergunta só:** qual o status de `/api/v1/members/basic`?

#### Fica aberto

- ⏳ Rodar o 59 e sondar. **Se `members/basic` responder 200, a auditoria de carteira sai do
  "depende da franqueadora" e a prioridade da mensagem para o TI muda.**
- ⏳ Se responder 200, ainda falta um coletor para ele — endpoint aberto não é dado em casa.
- ⏳ Refazer esta varredura por campo quando surgir auditoria nova. **É barata e nunca tinha sido
  feita.**
