---
data: 2026-09-01T21:50:00Z
titulo: A sonda dos 34 endpoints conferida parametro a parametro — e o 500 que eu chamei de instabilidade da EVO e erro nosso
estado: MEDIÇÃO; correção de um registro meu e de um item da mensagem para o TI
---

Pergunta do Gustavo: **"o leitor dos endpoints já está lendo tudo certo?"**

⭐ **Depois de dois nomes de parâmetro inventados no mesmo dia** (`startDate`/`endDate` no
check-in, `saleDateStart`/`saleDateEnd` na venda), responder isso de memória seria irresponsável.
Conferi os **34 caminhos do catálogo contra o Swagger, parâmetro a parâmetro** — não só o caminho,
que foi o que a conferência de 01/09 de madrugada tinha feito.

**Os 34 caminhos existem.** Nenhum inventado, nenhuma versão errada. Quatro problemas, e um deles
é sério.

#### 🔴 O sério: o 500 do `receivables-conciliation` é erro nosso, não da EVO

`GET /api/v1/receivables/receivables-conciliation` tem **três parâmetros obrigatórios**:

```
conciliationType · chargeDateStart · chargeDateEnd
```

**A sonda manda só `?take=1`.** Chamada sem parâmetro obrigatório devolve 500.

⚠️ **E isso já saiu de casa como diagnóstico errado.** A mensagem para o TI da Gaviões, item 5,
diz textualmente:

> *"`GET /api/v1/receivables/receivables-conciliation` → 500 nas três… Parece erro/instabilidade
> do lado da EVO, não permissão. Se vocês quiserem abrir chamado com eles, tenho os horários
> exatos das chamadas."*

**É a nossa chamada que está incompleta.** Se essa mensagem já foi enviada, ela pede à
franqueadora que abra chamado com o fornecedor por um defeito nosso.

> ⭐ **A lição, e é a terceira variação da mesma família hoje:** *código de erro não é diagnóstico.*
> 403 eu tratei como permissão e estava certo; 500 eu tratei como instabilidade e estava errado.
> **Antes de atribuir um erro ao outro lado, conferir se a nossa chamada está completa** — a lista
> de obrigatórios está no Swagger, a uma leitura de distância.

⚠️ **O `receivables/debtors` continua sem explicação.** Ele **não** tem parâmetro obrigatório no
Swagger, e deu 200 na Rio das Pedras e 500 nas outras duas **na mesma rodada**. Esse permanece como
candidato a instabilidade — mas agora é o único, e a mensagem deve dizer só dele.

#### Três problemas menores: a flag `take` mente em três caminhos

O catálogo marca `take: true` e a sonda manda `?take=1`. Estes três **não aceitam `take`**:

| Caminho | O que acontece |
|---|---|
| `/api/v1/management/aggregators/checkins/search` | o parâmetro é **`Take` maiúsculo** — o minúsculo é ignorado |
| `/api/v1/members/services` | não tem paginação por `take` |
| `/api/v1/partnership` | idem |

**Não quebram nada hoje** — a sonda só quer saber se o caminho responde 200, e parâmetro
desconhecido é ignorado. Mas a flag é usada para montar URL, e **flag que mente vira defeito no dia
em que alguém confiar nela** — foi exatamente assim que os dois nomes inventados sobreviveram.

#### O que a conferência de madrugada tinha deixado passar

Ela comparou **caminhos**. Não comparou **parâmetros**. Os dois erros do dia estavam nos
parâmetros, e este terceiro também.

> ⭐ **Conferir a lista de caminhos e chamar isso de "o catálogo está certo" foi o erro de método.**
> Um caminho certo chamado com parâmetro errado é indistinguível de um caminho errado — e mais
> perigoso, porque responde 200.

#### Fica aberto

- ⏳ **Corrigir o item 5 da mensagem para o TI** antes de mandar — ou mandar correção, se já foi.
- ⏳ Prompt para: `Take` maiúsculo no catálogo do check-in, tirar `take` de `members/services` e
  `partnership`, e dar ao `receivables-conciliation` os três obrigatórios em vez de `?take=1`.
- ⏳ ⚠️ **Conferir o mesmo para os endpoints que ainda não sondamos** — a lista de ~40 GET que
  interessam inclui `membermembership/{id}`, `creditcard` e `pjbank-boletos`.
