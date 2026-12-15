---
tipo: referencia
area: evo
---

# EVO — as três unidades medidas, e a Taipas ficou de fora da liberação

**27/08/2026, 13h37.** Sonda de 33 caminhos, commit `c9dda1f1`, rodada nas três chaves.
Substitui `EVO_Permissoes_Medidas_2026-08-27.md` (13 caminhos, quatro na versão errada) e
completa `EVO_Mapa_Completo_RDP_2026-08-27.md`.

---

## O placar

| Unidade | Caminhos que respondem | Filial confirmada |
|---|---|---|
| Rio das Pedras | **21 de 34** | `salvo: 54 · confere` |
| Aricanduva | **21 de 34** | `salvo: 14 · confere` |
| **Taipas** | **4 de 34** | não deu — `group-branches` bloqueado |

## O achado: a liberação não chegou na Taipas

Vinte e sete caminhos em **403** na chave da Taipas, incluindo os básicos que estão
abertos nas outras duas: `configuration`, `group-branches`, `members`, `sales`,
`membership`, `entries`, `turnstiles`, `activeclients` — e o de check-ins de agregador.

Respondem **200** só quatro: `costcenter`, `revenuecenter`, `product`, `partnership`.
Mais `receivables`, que devolve o **400** esperado (quer filtro de data) e é o que
sustenta a importação.

A franqueadora disse que a liberação valeria para as três unidades. **Valeu para duas.**

Isso também explica por que o diagnóstico antigo da Taipas não devolvia painel: quase
tudo dava 403.

## Rio das Pedras × Aricanduva: quase iguais, uma diferença

As duas respondem 21 de 34, com a mesma lista — **exceto `/api/v1/bank-accounts`**:

| Caminho | RDP | ARI |
|---|---|---|
| `/api/v1/bank-accounts` | **403** | **200** |

Já tinha aparecido na sonda antiga e se confirmou na nova. A liberação foi feita chave
por chave, e nem as duas que passaram ficaram idênticas.

## O que está aberto nas duas (21)

`management/aggregators/checkins/search` · `membership` (v3) · `membership/category` ·
`members` (v2) · `members/active-members` · `members/services` · `sales` (v2) ·
`sales/by-session-id` · `receivables/debtors` · `costcenter` · `revenuecenter` ·
`entries` · `accessControl/turnstiles` · `product` · `partnership` · `configuration` ·
`configuration/group-branches` · `configuration/gateway` · `configuration/card-flags` ·
`configuration/card-translation` · `management/activeclients`

## O que continua bloqueado nas duas (8)

| Caminho | O que se perde |
|---|---|
| `/api/v1/payables` | **A despesa.** Continua 100% digitada à mão |
| `/api/v2/employees` | **O consultor da venda** |
| `/api/v1/employees/permissions` | Catálogo de perfis |
| `/api/v3/membermembership` | **Qual plano cada aluno tem** |
| `/api/v1/sales/sales-items` | Itens da venda |
| `/api/v1/voucher` | Campanhas — explicariam os 94 recebíveis fora de tabela |
| `/api/v1/service` | Catálogo de serviços |
| `/api/v2/invoices/get-invoices` | Notas fiscais |

Mais `bank-accounts`, só na Rio das Pedras.

## Instabilidade, não bloqueio

`/api/v1/receivables/debtors` deu **500** na primeira rodada e **200** na segunda, na
mesma chave. `receivables-conciliation` continua **500** nas três.
`/api/v1/members/latest-transfer` dá **404** — o caminho não existe assim.

**Não pedir liberação para esses três.** Não é permissão.

---

## As filiais, confirmadas pela fonte

`group-branches` agora é lido corretamente. A chave enxerga **188 linhas de filial**,
distribuídas em cinco grupos: *Franqueadora*, *REDE Academia*, *REDE Academia + Studio*,
*Todas*, *Todas Unidades* — a mesma filial aparece em vários grupos.

Os três ids do cadastro estão confirmados pelo próprio EVO:

```
54 — Rio das Pedras
14 — Aricanduva
13 — Taipas
```

Fecha a pendência aberta em 24/08. Os palpites que vinham de amostragem de 50 registros
estavam certos, mas agora têm fonte.

## Duas asperezas da tela, para arrumar quando sobrar

1. **A linha "o EVO diz:" despeja os 188 ids em sequência**, com repetição, e é
   ilegível. Deveria dizer só se o id salvo está na lista e com que nome — a verificação,
   não o despejo.
2. **A lista repete a mesma filial uma vez por grupo.** Deduplicar por id, juntando os
   grupos numa linha só, corta de 188 para pouco mais de 60.

Nenhuma das duas atrapalha a leitura do que importa. O comparativo verde
`salvo: 54 · confere` está correto e é o que decide.

---

## O que fazer agora

1. **Pedir a liberação da Taipas.** É o item mais barato e o de maior retorno: hoje ela
   está com 4 de 34 enquanto as irmãs estão com 21. Mesmo pedido, mesma franqueadora, e o
   mapa medido serve de anexo.
2. **Pedir os oito que faltam nas três** — com destaque para `payables` (acaba com a
   digitação da despesa), `employees` (dá nome ao consultor) e `membermembership` (liga
   aluno a plano). Não é mais "liberem o perfil completo": é uma lista curta e nominal.
3. **Começar a auditoria de repasse dos agregadores** na Rio das Pedras e na Aricanduva —
   o `checkins/search` está aberto nas duas.

