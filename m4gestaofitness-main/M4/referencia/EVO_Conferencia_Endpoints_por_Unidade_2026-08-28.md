---
tipo: referencia
area: evo
---

# EVO — conferência dos 33 caminhos, unidade por unidade

**28/08/2026.** Sonda completa rodada nas três chaves depois da segunda rodada de
liberação. Versão navegável publicada como artefato **"Conferência de Endpoints EVO"**.

## Placar

| Unidade | 20/08 | 27/08 | 28/08 | Recebíveis carregados | Filial |
|---|---|---|---|---|---|
| Rio das Pedras | 1 | 21 | **24 de 34** | 12.882 · R$ 1.425.204 | 54 |
| Aricanduva | 1 | 21 | **23 de 34** | 11.335 · R$ 1.009.864 | 14 |
| Taipas | 1 | 4 | **23 de 34** | 13.084 · R$ 1.313.497 | 13 |

## A matriz

| Caminho | RDP | ARI | TAI |
|---|---|---|---|
| `v1/management/aggregators/checkins/search` | 200 | 200 | 200 |
| `v3/membermembership` | **403** | **403** | **403** |
| `v3/membership` | 200 | 200 | 200 |
| `v1/membership/category` | 200 | 200 | 200 |
| `v2/members` | 200 | 200 | 200 |
| `v2/members/active-members` | 200 | 200 | 200 |
| `v1/members/services` | 200 | 200 | 200 |
| `v1/members/latest-transfer` | 404 | 404 | 404 |
| `v2/sales` | 200 | 200 | 200 |
| `v1/sales/sales-items` | **403** | **403** | **403** |
| `v1/sales/by-session-id` | 200 | 200 | 200 |
| `v2/employees` | 200 | 200 | 200 |
| `v1/employees/permissions` | **403** | **403** | **403** |
| `v1/receivables` | 400 | 400 | 400 |
| `v1/receivables/debtors` | 200 | 500 | 500 |
| `v1/receivables/receivables-conciliation` | 500 | 500 | 500 |
| `v1/payables` | 200 | 200 | **403** |
| `v1/costcenter` | 200 | 200 | 200 |
| `v1/revenuecenter` | 200 | 200 | 200 |
| `v1/bank-accounts` | **403** | 200 | 200 |
| `v2/invoices/get-invoices` | **403** | **403** | **403** |
| `v1/entries` | 200 | 200 | 200 |
| `v2/accessControl/turnstiles` | 200 | 200 | 200 |
| `v1/voucher` | 200 | **403** | 200 |
| `v1/product` | 200 | 200 | 200 |
| `v1/service` | **403** | **403** | **403** |
| `v1/partnership` | 200 | 200 | 200 |
| `v1/configuration` | 200 | 200 | 200 |
| `v1/configuration/group-branches` | 200 | 200 | 200 |
| `v2/configuration/gateway` | 200 | 200 | 200 |
| `v1/configuration/card-flags` | 200 | 200 | 200 |
| `v1/configuration/card-translation` | 200 | 200 | 200 |
| `v2/management/activeclients` | 200 | 200 | 200 |
| `v2/management/not-renewed` | 400 | 400 | 400 |

## Bloqueado nas três — cinco caminhos

1. **`v3/membermembership`** — qual plano cada aluno tem. **O mais valioso dos que
   restam:** temos a tabela de planos e não temos o vínculo, então não dá para conferir
   preço praticado contra preço de tabela.
2. `v1/sales/sales-items` — itens da venda
3. `v1/employees/permissions` — catálogo de perfis
4. `v2/invoices/get-invoices` — notas fiscais
5. `v1/service` — catálogo de serviços

## Falta em uma só — três caminhos, um por unidade

| Caminho | Falta em |
|---|---|
| `v1/bank-accounts` | Rio das Pedras |
| `v1/voucher` | Aricanduva |
| `v1/payables` | Taipas |

**Nenhum se repete, e cada um já está liberado nas outras duas.** Isso descarta
impedimento técnico e confirma o diagnóstico: a liberação é feita item a item, chave por
chave, e escapa uma em cada. São três cliques, não um pedido novo.

## Não é permissão — não pedir

- `receivables-conciliation` — **500** nas três. Erro do servidor.
- `receivables/debtors` — **200** na RDP e **500** nas outras duas, no mesmo minuto.
  Instabilidade confirmada por medição, não bloqueio.
- `members/latest-transfer` — **404** nas três. O caminho não existe assim; vale perguntar
  qual é o correto.
- `receivables` e `management/not-renewed` — **400**. Respondem, querem parâmetro.

## Fora da sonda — seis caminhos

Exigem id real. Um 404 por id inexistente seria lido como bloqueio, então ficam de fora
de propósito: `v1/membermembership/{id}`, `v2/members/{idMember}`,
`v1/members/{idMember}/creditcard`, `v2/sales/{idSale}`,
`v1/receivables/charge-batches/{id}`, `v1/voucher/get-codes-by-voucher-id/{id}`.

---

## O limite desta conferência, dito de frente

**Código 200 não é dado lido.** Tudo acima mede se o endpoint responde. **Nenhum dos 23 a
24 caminhos abertos teve o conteúdo lido** — a sonda guarda só o código, e a credencial
fica no servidor, então não dá para chamar a API de fora do app.

Onde isso mais pesa:

- **`aggregators/checkins/search`** — decide se a conferência de R$ 252 mil/mês fecha
  exata ou fica em média. A conta exata é a soma, por usuário, do mínimo entre check-ins
  do mês e o teto do plano; ela só existe se o retorno trouxer **identificador de usuário**
  e **plano** por check-in.
- **`payables`** e **`employees`**, que acabaram de abrir: antes de desenhar auditoria em
  cima deles é preciso ver o formato.

**Pedido escrito e entregue:** `prompt-lovable-evo-ver-amostra.md` (Downloads) — um botão
"ver amostra" por caminho, que mostra a URL chamada, o status e os primeiros 8.000
caracteres do corpo. É o mesmo mecanismo que revelou que as filiais vinham aninhadas
dentro de grupos, generalizado. Com validação no servidor contra o `EVO_CATALOGO`, só GET,
e nada gravado.

Sem essa build, a interpretação do check-in não sai do lugar.

