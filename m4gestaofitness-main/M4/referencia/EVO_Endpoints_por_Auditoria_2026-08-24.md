---
tipo: referencia
area: evo
---

# O que cada auditoria precisa da API do EVO

**24/08/2026.** Levantado no catálogo público da EVO API (`api.abcevo.com`), depois
da pergunta "quais endpoints vou precisar solicitar".

**Corrige `EVO_API_Inventario_2026-08-20`** em dois pontos graves: o endpoint da
catraca que eu vinha pedindo não serve para o que eu dizia, e existe um endpoint
dedicado ao check-in por agregador que eu nunca sondei.

## 1. A sondagem de 20/08 estava incompleta

Aquele diagnóstico testou **treze caminhos que eu supus** e concluiu, dos 403,
que a chave é restrita a recebíveis. A conclusão sobre a chave continua de pé — o
`/configuration` negado é prova forte. Mas o catálogo real da API tem **mais de
trinta seções**, e três endpoints que resolvem perguntas que eu tinha dado como
sem solução **nunca foram testados**.

Antes de mandar qualquer pedido à W12, **rodar o diagnóstico de novo com a lista
real** — parte do que eu ia pedir pode já estar liberada.

## 2. Catraca: eu estava pedindo o endpoint errado

| Endpoint | O que é de fato |
|---|---|
| `GET /api/v1/access-control/turnstiles` | **Lista as catracas como aparelho.** Não é log de acesso. |
| `POST .../access-control/entry-authorize` | Autoriza uma entrada. Escrita, não leitura. |
| `POST .../access-control/manual-liberation` | **Cria** liberação manual. Escrita, não auditoria. |
| `GET /api/v1/entries` | **O log de entradas.** É daqui que sai a auditoria de liberação manual. |

Ou seja: em `AccessControl` só existe um GET de leitura, e ele lista equipamento.
A auditoria de "quem liberou pelo teclado na conta SUPORTEEVO" depende de
`/entries`, não de `turnstiles`.

E o `entries`, que eu tinha registrado como **nome ambíguo** ("pode ser lançamento
financeiro ou entrada de catraca"), está catalogado na seção **Entries**, junto de
check-ins. É entrada de catraca. A outra metade da despesa é `Payables`, que tem
seção própria.

## 3. O achado: existe um relatório de check-in por agregador

```
GET /api/v1/management/aggregators/checkins/search
```

| Parâmetro | Tipo |
|---|---|
| `DtStart`, `DtEnd` | date-time |
| `IdBranch`, `IdBranchOrigin` | int32 |
| `CheckinBranchIds` | array |
| `Aggregators` | array — **1 Wellhub/Gympass · 2 Totalpass · 7 Gurupass · 9 GoGood** |
| `Skip`, `Take` | int32 |

Resposta: `total` + `list` com `idMember`, `idProspect`, `name`, `originBranchId`,
`originBranchName`, `checkinBranchId`, `checkinDate`, `checkinTime`, `status`,
`product`, `tokenUsed`, `aggregator`.

**Por que isto muda tudo.** O contrato dos agregadores é *por usuário, por mês,
com teto de check-ins pagos*. `idMember` + `checkinDate` + `aggregator` dá
exatamente essa unidade — check-ins por aluno por mês, por agregador. E `product`
é candidato natural a ser o plano (TP1, TP1+, TP2, TP3).

A auditoria de **R$ 252 mil por mês com conferência zero** — a maior exposição da
lista inteira — sai deste endpoint sozinho. Não depende da catraca, não depende de
webhook, não depende da TotalPass responder.

Isso não anula o que está em `Agregadores_API_e_Modelo_de_Repasse_2026-08-23`: a
API da TotalPass continua sem histórico e sem repasse, e as perguntas a eles
continuam de pé. O que muda é que **a contagem do nosso lado passa a existir sem
eles**.

## 4. Outros três que eu dava como sem solução

**`GET /api/v1/member-memberships/summary`** — o vínculo aluno ↔ plano.
`Taxas_Maquininha` §5 registra, correto, que *o recebível não nomeia o plano*.
Continua verdade pelo recebível. Mas o vínculo existe por outro caminho, e é ele
que transforma "método de pagamento inválido" e "preço fora da tabela" de opinião
em consulta.

**`GET /api/v1/vouchers`** (seção Voucher, com `Get all vouchers code by voucher
id` e `Validate the voucher`) — se as campanhas comerciais estiverem cadastradas
como voucher no EVO, a lista de campanhas de junho que está esperando o Gustavo
**sai da API** em vez de ser digitada. A confirmar.

**`GET /api/v1/receivables/debts`** — inadimplência, "similar ao relatório padrão
de cobrança". Está na seção **Receivables**, que é justamente a única que a chave
já acessa. **Pode já funcionar hoje, sem pedir nada.** Testar primeiro.

Na mesma seção há também `Get receivables conciliation report` e `Get cost center`
— mesma hipótese, mesmo teste.

E em `Management`: `Get active clients` e `Get non-renewed clients` — ativos e
churn, hoje digitados à mão uma vez por mês.

## 5. A tabela: cada auditoria e o que ela precisa

Legenda: ✅ temos · ⚠️ testar (pode já estar liberado) · ❌ falta liberar ·
👤 depende do Gustavo · 🏦 depende de terceiro que não é a W12

### Vendido × Recebido · Direto

| Precisa | Estado |
|---|---|
| `GET /api/v1/receivables` | ✅ |
| Extrato Santander | ✅ |

**Roda hoje, e já rodou.** Julho: 46 de 48 batendo, R$ 2.768,80 de PIX sem venda.

### Vendido × Recebido · Agregadores ← maior exposição

| Precisa | Estado |
|---|---|
| `GET /api/v1/management/aggregators/checkins/search` | ❌ |
| Extrato (repasse por CNPJ) | ✅ |
| Cadastro: agregador × plano × valor por check-in × teto × vigência | 👤 |

### Vendido × Recebido · Cartão

| Precisa | Estado |
|---|---|
| `GET /api/v1/receivables` | ✅ |
| Extrato Santander | ✅ |
| Carga histórica do EVO (meses anteriores) | a construir, **não depende de ninguém** |
| Extrato Eletrônico da GetNet (EDI) | 🏦 GetNet |
| Tabela de taxas do contrato | 👤 |
| `Get receivables conciliation report` | ⚠️ |

### Comercial (preço fora de tabela, método inválido, desconto, parcelamento)

| Precisa | Estado |
|---|---|
| `GET /api/v1/receivables` | ✅ |
| `GET /api/v1/member-memberships/summary` — plano de cada aluno | ❌ |
| `GET /api/v1/memberships` + categorias — a tabela de planos | ❌ |
| `GET /api/v1/vouchers` — campanhas de desconto | ❌ ⚠️ |
| `GET /api/v1/sales` + `sale-by-id` — a venda | ❌ |
| `GET /api/v1/employees` — o consultor | ❌ |
| `GET /api/v1/members` | ❌ |
| Métodos e parcelamento permitidos por plano | 👤 |
| Tabelas de planos de Aricanduva e Taipas | 👤 |

### Despesa

| Precisa | Estado |
|---|---|
| `GET /api/v1/payables` + `Get cost center` | ❌ |
| Extrato Santander | ✅ |
| Cadastros do app (fixas, locação, financiamentos) | ✅ |

### Royalties e Fundo de Propaganda

| Precisa | Estado |
|---|---|
| DRE do M4 | ✅ |
| Extrato | ✅ |
| Percentual do contrato de franquia | 👤 |

### Acesso × Contrato — **fora de escopo nesta rodada**

| Precisa | Estado |
|---|---|
| `GET /api/v1/entries` — log de entradas | ❌ |
| `GET /api/v1/member-memberships/summary` | ❌ |

Mantido na tabela porque a **auditoria de liberação manual** (entradas liberadas
pelo teclado na conta SUPORTEEVO, campo "Liberado por" vazio) depende do mesmo
`/entries` — e essa é fraude direta, não risco de cancelamento. Vale reavaliar se
ela entra na rodada atual.

### KPIs que hoje são digitados à mão

| Precisa | Estado |
|---|---|
| `Management/Get active clients` — ativos | ❌ |
| `GET /api/v1/receivables/debts` — inadimplentes | ⚠️ **pode já funcionar** |
| `Management/Get non-renewed clients` — churn | ❌ |

## 6. Ressalva sobre os caminhos exatos

Os **nomes de seção e as capacidades** vêm do catálogo público e são firmes. Os
**caminhos exatos** (`/api/v1/...`) foram extraídos das páginas de documentação e
podem divergir na barra ou no plural — por exemplo, sondei
`/api/v2/accessControl/turnstiles` em 20/08 e o catálogo mostra
`/api/v1/access-control/turnstiles`. Confirmar no diagnóstico antes de concluir
qualquer coisa a partir de um 404.

O único caminho com parâmetros e resposta conferidos campo a campo é o do
relatório de agregadores.

## 7. Ordem do pedido à W12

1. `management/aggregators/checkins/search` — R$ 252 mil/mês sem conferência.
2. `member-memberships/summary`, `memberships`, `members` — o plano de cada aluno.
3. `sales`, `sale-by-id`, `employees` — a venda e o consultor.
4. `payables`, `cost-center` — a despesa lançada no EVO.
5. `entries` — log de entradas, para a liberação manual.
6. `vouchers` — campanhas.
7. `configuration`, `bank-accounts`, `invoices`, `activities`, `prospects`,
   `access-control/turnstiles` — completam, sem urgência.

Melhor ainda: pedir **perfil completo de leitura** de uma vez, e usar esta ordem
só se a W12 exigir justificativa recurso a recurso.

