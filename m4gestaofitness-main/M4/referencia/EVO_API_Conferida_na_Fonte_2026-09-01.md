---
tipo: referencia
area: evo
---

# EVO — a API inteira, conferida na fonte, e o que falta em cada unidade

**01/09/2026, madrugada.** Feito enquanto o Gustavo descansava. Tudo aqui é medido ou lido
na documentação oficial — nada é estimado.

---

## 1. A fonte: o Swagger oficial da EVO

Achado em **`https://evo-integracao.w12app.com.br/swagger/index.html`** (sem o `-api`, que é
só o host das chamadas). O arquivo `/swagger/v1/swagger.json` foi lido inteiro.

| | |
|---|---|
| Título | **EVO API v1** |
| Host das chamadas | `https://evo-integracao-api.w12app.com.br` |
| **Caminhos** | **124** |
| **Operações** (método + caminho) | **138** |
| Nosso catálogo até agora | **34** |

⭐ **A API é quase quatro vezes maior do que o nosso catálogo.** Não é que estávamos errados —
os 34 estão todos certos, caminho por caminho, versão por versão. É que existe muito mais.

---

## 2. Conferência do nosso catálogo — os 34 estão corretos

Cruzei um a um contra o Swagger. **Nenhum caminho nosso está com versão errada, nome errado ou
inexistente.** As correções de 24/08 (v2 em `members`/`sales`/`employees`, v3 em
`membership`/`membermembership`, `costcenter` numa palavra, `voucher` no singular,
`accessControl` em camelCase) estão todas confirmadas pela fonte.

⚠️ **Uma correção do que eu tinha registrado errado:**
**`/api/v1/members/latest-transfer` EXISTE no Swagger** (*"Get member's latest branch
transfer"*). O 404 que a sonda pega não é "caminho não existe" — é **falta de parâmetro**
(o endpoint quer o aluno). **Isso sai da lista de pedidos à franqueadora**; era pedido inútil.

---

## 3. ⭐ Três achados que mudam o que precisamos pedir

### 3.1. O endpoint de check-ins de agregador estava sendo chamado errado — por mim

O Swagger diz que `GET /api/v1/management/aggregators/checkins/search` recebe:

```
DtStart, DtEnd, IdBranch, IdBranchOrigin, CheckinBranchIds[], Aggregators[], Skip, Take
```

**Eu vinha mandando `startDate` e `endDate`** — nomes que inventei, registrados como palpite em
31/08. Por isso a amostra voltava `{"total": 0, "list": []}`: **o filtro era ignorado**.
O nome certo é **`DtStart` / `DtEnd`**, com D maiúsculo.

E o retorno (`CheckinResponseItemViewModel`) traz, por check-in:

```
idMember · idProspect · name · originBranchId · originBranchName
checkinBranchId · checkinDate · checkinTime · status · product · tokenUsed · aggregator
```

⭐ **Tem `idMember`, tem `product` (o plano) e tem `aggregator`.** É exatamente a matéria-prima
da conferência de repasse — e o endpoint **já responde 200 nas três unidades**.
**Não precisa pedir nada à franqueadora para isso. Precisa corrigir o nosso código.**

### 3.2. `/api/v2/sales` já traz o vendedor — a pendência de 31/08 está respondida

O retorno de `GET /api/v2/sales` tem:

```
idEmployee · nameEmployee · idEmployeeSale · nameEmployeeSale
idCommissionedEmployee · nameCommissionedEmployee
```

⭐ **A auditoria de desconto fora do padrão consegue apontar quem vendeu** — e o `sales` já está
200 nas três. A pendência registrada como *"o elo teria de vir de um idEmployee dentro de
/api/v2/sales — não verificado"* fica **respondida: vem, sim.**

### 3.3. `/api/v1/sales/sales-items` provavelmente não é necessário

O retorno de `/api/v2/sales` traz **`saleItens` embutido**, e o item
(`SaleItensViewModel`) tem:

```
description · item · itemValue · saleValue · quantity · idMembership
discount · corporateDiscount · tax · voucher · accountingCode
idMemberMembership · valueNextMonth · idProduct · idService
```

⭐ Tem **desconto**, **voucher**, **idMembership** (o plano) e **`idMemberMembership`** (o
contrato do aluno). Ou seja: para quem comprou no período, dá para ligar aluno → plano → preço
**sem** o `membermembership`.

⚠️ **Ressalva honesta:** não consegui confirmar na prática porque a amostra de `/api/v2/sales`
sem filtro de data voltou `[]` (não houve venda hoje de madrugada). **Precisa de uma amostra
com janela de data para cravar se o `saleItens` vem preenchido.** Se vier, o
`sales-items` sai do pedido de vez.

---

## 4. O estado de hoje, medido — 01/09/2026, 04h11 a 04h16

Sonda dos 34 caminhos rodada nas três chaves, uma depois da outra.

| Unidade | Respondem |
|---|---|
| Rio das Pedras | **24 de 34** |
| Aricanduva | **23 de 34** |
| Taipas | **23 de 34** |

### 4.1. Bloqueado nas TRÊS (403) — cinco caminhos

| Caminho | Para quê | Ainda vale pedir? |
|---|---|---|
| **`/api/v3/membermembership`** | **Qual plano cada aluno tem** | ⭐ **Sim — é o pedido nº 1** |
| `/api/v2/invoices/get-invoices` | Notas fiscais | Sim, prioridade menor |
| `/api/v1/service` | Catálogo de serviços | Sim, prioridade menor |
| `/api/v1/sales/sales-items` | Itens da venda | ⚠️ **Provavelmente não** — vem dentro de `/api/v2/sales` |
| `/api/v1/employees/permissions` | Catálogo de perfis | ⚠️ **Não** — `/api/v2/employees` (200) já traz `accessProfile` e `permission` |

### 4.2. Bloqueado em UMA unidade só — três caminhos, um por unidade

| Caminho | RDP | ARI | TAI | O que perde |
|---|---|---|---|---|
| `/api/v1/payables` | 200 | 200 | **403** | **Taipas** continua com 100% da despesa digitada à mão |
| `/api/v1/bank-accounts` | **403** | 200 | 200 | **Rio das Pedras** não lista as contas bancárias do EVO |
| `/api/v1/voucher` | 200 | **403** | 200 | **Aricanduva** não explica desconto por campanha |

⭐ **Cada uma falta em exatamente uma unidade, e é diferente em cada uma.** Isso é a prova de
que a liberação foi feita item a item e ficou desigual — é o argumento mais útil da mensagem.

### 4.3. Não é permissão — não pedir

| Caminho | Retorno | Leitura |
|---|---|---|
| `/api/v1/receivables` | 400 nas três | Esperado: quer filtro de data |
| `/api/v2/management/not-renewed` | 400 nas três | Esperado: quer parâmetro |
| `/api/v1/receivables/receivables-conciliation` | **500** nas três | Erro do servidor da EVO |
| `/api/v1/receivables/debtors` | 200 RDP · **500** ARI e TAI | Instável — variou entre medições |
| `/api/v1/members/latest-transfer` | 404 nas três | **O caminho existe**; falta parâmetro |

### 4.4. Respondendo nas três (200) — 22 caminhos

`aggregators/checkins/search` · `v3/membership` · `membership/category` · `v2/members` ·
`v2/members/active-members` · `members/services` · `v2/sales` · `sales/by-session-id` ·
`v2/employees` · `receivables/debtors` (só RDP) · `costcenter` · `revenuecenter` · `entries` ·
`v2/accessControl/turnstiles` · `product` · `partnership` · `configuration` ·
`configuration/group-branches` · `v2/configuration/gateway` · `configuration/card-flags` ·
`configuration/card-translation` · `v2/management/activeclients`

---

## 5. ⭐ O que existe na API e nunca foi pedido

Dos 124 caminhos, estes nunca entraram no nosso catálogo e têm valor direto:

| Caminho | Para quê |
|---|---|
| ⭐ **`GET /api/v2/webhook`** e `POST /api/v1/webhook` | **A EVO tem webhook.** Em vez de varrer a API, ela avisa quando acontece. Muda a arquitetura do worker. |
| `GET /api/v1/membermembership/{id}` | O **preço efetivamente praticado** naquele contrato |
| `GET /api/v2/members/{idMember}` | Ficha completa do aluno |
| `GET /api/v1/members/basic` | Dados básicos, mais barato de varrer |
| `GET /api/v1/members/{idMember}/creditcard` | **Cartão em arquivo** — pega recorrente sem cartão e cartão vencido |
| `GET /api/v1/receivables/pjbank-boletos` | Boletos PJBank da filial |
| `GET /api/v1/receivables/charge-batches/{id}` | Resultado das tentativas de cobrança em lote |
| `GET /api/v1/configuration/occupation` | Ocupação |
| `GET /api/v2/management/prospects` · `/api/v1/prospects` | Leads |
| `GET /api/v1/activities/*` (14 caminhos) | Aulas, agenda, matrícula em turma |
| `GET /api/v1/appointment*` (6 caminhos) | Agendamentos |
| `GET /api/v1/workout/*` e `/api/v2/workout/*` (9 caminhos) | Treinos |
| `GET /api/v1/parking/*` | Estacionamento |
| `GET /api/v1/pix/qr-code` | QR de Pix |
| `GET /api/v1/carts` | Carrinho |

⚠️ **Nenhum destes foi sondado** — não sabemos se respondem ou dão 403. O webhook é o que mais
merece uma pergunta.

⚠️ **A API tem escrita** (`POST`, `PUT`, `PATCH`, `DELETE`) em quase tudo: cancelar contrato,
criar venda, bloquear aluno, mandar push. **Nós não usamos e não queremos** — vale dizer isso
na mensagem, porque tranquiliza quem libera.

---

## 6. O pedido, enxuto

**Nas três unidades:**
1. ⭐ `/api/v3/membermembership` — o vínculo aluno ↔ plano. É o que falta para conferir preço.
2. `/api/v2/invoices/get-invoices` — notas fiscais.
3. `/api/v1/service` — catálogo de serviços.

**Uma por unidade:**
4. `/api/v1/payables` — **só na Taipas**.
5. `/api/v1/bank-accounts` — **só na Rio das Pedras**.
6. `/api/v1/voucher` — **só na Aricanduva**.

**Uma pergunta:** o webhook (`/api/v1/webhook`) está disponível para o nosso perfil?

**O que NÃO pedir:** `sales/sales-items` (vem dentro de `/api/v2/sales`),
`employees/permissions` (o `/api/v2/employees` já resolve), `members/latest-transfer` (existe,
falta parâmetro), e os três com 500 ou 400, que não são permissão.

---

## 7. O que fica para o nosso lado, sem depender de ninguém

1. ⭐ **Corrigir `DtStart`/`DtEnd`** no `evoCatalogo.ts`. Isso sozinho destrava a conferência de
   repasse de agregador por unidade — check-in com `idMember`, `product` e `aggregator`.
2. **Amostrar `/api/v2/sales` com janela de data**, para confirmar se `saleItens` vem
   preenchido. Se vier, o `sales-items` sai do pedido.
3. **Ampliar a sonda** dos 34 para pelo menos os ~40 caminhos `GET` que interessam, incluindo
   webhook, `membermembership/{id}`, `creditcard` e `pjbank-boletos`.

