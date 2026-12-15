---
tipo: referencia
area: infra
---

# `extras.meta` — o que se perdia, o tamanho real, e o conserto

Escrito em **27/08/2026, 17h**. **Corrigido às 18h**, depois de eu medir o alcance de verdade.
Leia a correção antes de agir por este documento.

---

## ⚠️ Correção do alarme original

A primeira versão deste documento dizia **"dez cadastros, 176 chaves em risco"** e pedia para
não abrir nem salvar nenhum cadastro de financiamento. **Estava errado, e errado para mais.**

Contei as linhas do banco cujo `meta` tinha chaves fora da lista branca, e não conferi se a
interface alcança cada uma. `loadExtras`, em `src/lib/finance/extras.server.ts` linha 21, faz:

```ts
const base = ((rows ?? []) as Extra[]).filter((r) => r.kind !== "financiamento");
```

As linhas `kind='financiamento'` da tabela `extras` são descartadas **antes de chegar a qualquer
tela**. Os oito CDC/FGI e o ROTHA — **170 das 176 chaves** — não podiam ser abertos, editados nem
salvos. Não havia clique possível. (Os cartões de financiamento que aparecem na tela vêm de
outra tabela, `financiamentos`, editada por `upsertFinanciamento`, que não encosta em
`extras.meta`.)

**O risco real era um cadastro e seis chaves**: o APORTE ARICANDUVA (`kind='investimento'`), que
aparece na aba Investimentos, tem lápis, e perdia `tipo`, `destino`, `retorno`, `era_kind`,
`finalidade` e `reclassificado_em` a cada salvamento.

---

## O defeito, e por que ele existia

O formulário montava o `meta` **do zero** a cada salvamento
(`const meta = {}`, `src/routes/_authenticated/finance/cadastros.tsx:870`) e o servidor gravava a
coluna inteira por cima, sem ler o que estava lá
(`meta: (data.meta ?? {}) as never`, `saveExtra`). Como `meta` era `.optional()` no zod, **omitir
o campo também não preservava nada: gravava `{}`**.

O raio de perda, medido caminho a caminho:

| caminho | kinds que passam por ele |
|---|---|
| `ExtraDialog` em `cadastros.tsx` | `locacao`, `investimento`, `entrada` |
| `IptusCard` em `cadastros.tsx` | `iptu` |
| `AddExtraDialog` em `lancamentos.tsx` | `despesa`, `entrada` |
| ~~financiamento~~ | fora: filtrado em `loadExtras` **e** a aba usa outro painel |
| ~~`fixa`~~ | fora: `setFixedExpense` faz UPDATE direcionado |

## O conserto (prompt_21, commit `5d7a7daa`)

A regra passou a morar **num lugar só, no servidor**: cada formulário declara de quais chaves é
dono (`metaChaves`), e `saveExtra` lê o `meta` atual antes do UPDATE — só as chaves declaradas são
substituídas ou removidas, o resto passa intacto. Módulo puro `src/lib/finance/meta.ts` com
`mesclarMeta` e as três listas (`META_CADASTRO`, `META_IPTU`, `META_AVULSA`).

Consertar só o `ExtraDialog` teria deixado o IPTU e o `lancamentos.tsx` sangrando — por isso
servidor, e não formulário.

**Testado de verdade em 27/08:** APORTE ARICANDUVA aberto e salvo sem tocar em nada; as seis
chaves ficaram, byte a byte, mais `refYear`/`refMonth` que o formulário escreveu porque é dono
delas. Oito chaves. Antes desta build, o mesmo clique deixaria duas.

## Uma perda latente que o conserto formalizou — vale rever

`paid_by_unit_id` está em `META_CADASTRO`, mas o `ExtraDialog` só o **escreve** quando `isFin`
(`cadastros.tsx:871`) — e `isFin` nunca é verdade ali dentro, porque financiamento não chega ao
`ExtraDialog`. Ou seja: a chave é declarada como "do formulário" e nunca reescrita, então um
salvamento a apaga.

Hoje isso é inofensivo — **nenhum cadastro tem `paid_by_unit_id`** (conferido em 27/08). Mas
`loadExtras:15` filtra por unidade com `unit_id.eq.X OR meta->>paid_by_unit_id.eq.X`, então no dia
em que alguém usar esse campo, salvar o cadastro muda em qual unidade ele aparece. O conserto é
tirar `paid_by_unit_id` de `META_CADASTRO` (ninguém escreve, então ninguém precisa apagar) ou
fazer o formulário devolvê-lo para todos os kinds. Junto com isso, duas linhas mortas:
`cadastros.tsx:871` (`isFin` dentro do ExtraDialog) e `:601` (`kind === "financiamento"` dentro do
`ExtrasPanel`), vestígios de quando financiamento era `extras`.

---

## Cópia de segurança — como restaurar, se precisar

Fotografia de 27/08/2026 17h. Cada `update` é independente e idempotente. Os oito primeiros são
de cadastros **inalcançáveis pela tela**; ficam aqui como retrato, não como risco.

```sql
-- APORTE ARICANDUVA (Life Fitness) — investimento, ALCANÇÁVEL pela tela
update public.extras set meta = '{"tipo": "aporte", "destino": "Academia Aricanduva", "retorno": false, "era_kind": "financiamento", "finalidade": "retrofit Life Fitness", "reclassificado_em": "2026-08-10"}'::jsonb where id = 'e659e644-55fd-4293-8ee4-de7d3bf9c3b7';

-- CDC ARICANDUVA 370K (ARI)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 22.05, "cet_am": 1.65, "agencia": "0001", "taxa_aa": 20.41, "taxa_am": 1.56, "titular": "ACADEMIA ARICANDUVA LTDA", "carencia": false, "valor_iof": 6792.12, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130348107", "nro_contrato": "00330001860000037670", "saldo_devedor": 322693.48, "valor_liberado": 370712.70, "data_contratacao": "2025-05-19", "primeira_parcela": "2025-06-19", "saldo_devedor_em": "2026-08-05", "valor_financiado": 379494.82, "ultimo_vencimento": "2030-05-19"}'::jsonb where id = '7c0ea801-d72d-417b-8b99-5b0668cdd3c0';

-- CDC ARICANDUVA 815K (ARI)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 21.44, "cet_am": 1.61, "agencia": "0001", "taxa_aa": 19.99, "taxa_am": 1.53, "titular": "ACADEMIA ARICANDUVA LTDA", "carencia": false, "valor_iof": 14861.63, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130348107", "nro_contrato": "00330001860000037630", "saldo_devedor": 670740.15, "valor_liberado": 815218.00, "data_contratacao": "2025-02-26", "primeira_parcela": "2025-03-26", "saldo_devedor_em": "2026-08-05", "valor_financiado": 832069.63, "ultimo_vencimento": "2030-02-26"}'::jsonb where id = '76e4f460-3477-4cef-8f69-746ef0f85b00';

-- CDC LIFE FITNESS (RDP)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 29.55, "cet_am": 2.15, "agencia": "0001", "taxa_aa": 24.60, "taxa_am": 1.85, "titular": "ACADEMIA RIO DAS PEDRAS LTDA", "carencia": false, "valor_iof": 3457.75, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130349218", "nro_contrato": "00330001860000037710", "saldo_devedor": 99135.33, "valor_liberado": 108792.77, "data_contratacao": "2025-12-09", "primeira_parcela": "2026-01-09", "saldo_devedor_em": "2026-08-05", "valor_financiado": 114240.52, "ultimo_vencimento": "2028-12-09"}'::jsonb where id = '2c4821ef-fd95-4d34-ba6a-ea5913c7b114';

-- CDC MOVEMENT (ARI)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 20.05, "cet_am": 1.51, "agencia": "0001", "taxa_aa": 18.58, "taxa_am": 1.43, "titular": "ACADEMIA ARICANDUVA LTDA", "carencia": false, "valor_iof": 9846.85, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130348107", "nro_contrato": "00330001860000037520", "saldo_devedor": 418918.74, "valor_liberado": 540000.00, "data_contratacao": "2024-11-28", "primeira_parcela": "2024-12-28", "saldo_devedor_em": "2026-08-05", "valor_financiado": 551836.85, "ultimo_vencimento": "2029-11-28"}'::jsonb where id = '70bb24cf-654f-4647-a2d4-f0a72f87a41d';

-- CDC TOTAL HEALTH (ARI)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 21.94, "cet_am": 1.64, "agencia": "0001", "taxa_aa": 20.41, "taxa_am": 1.56, "titular": "ACADEMIA ARICANDUVA LTDA", "carencia": false, "valor_iof": 10311.40, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130348107", "nro_contrato": "00330001860000037640", "saldo_devedor": 483603.85, "valor_liberado": 564000.00, "data_contratacao": "2025-04-15", "primeira_parcela": "2025-05-15", "saldo_devedor_em": "2026-08-05", "valor_financiado": 576301.40, "ultimo_vencimento": "2030-04-15"}'::jsonb where id = '50a0bf70-fb42-40fd-8798-d9d281bc6965';

-- CDC X4 (ACADEMIA X4)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 23.56, "cet_am": 1.75, "agencia": "0001", "taxa_aa": 20.56, "taxa_am": 1.57, "titular": "ACADEMIA X 4 LTDA", "carencia": false, "valor_iof": 8786.30, "valor_tac": 1990.00, "modalidade": "0402", "conta_debito": "000130348066", "nro_contrato": "00330001860000037750", "saldo_devedor": 266177.21, "valor_liberado": 270000.00, "data_contratacao": "2026-03-25", "primeira_parcela": "2026-04-24", "saldo_devedor_em": "2026-08-05", "valor_financiado": 280776.30, "ultimo_vencimento": "2030-03-24"}'::jsonb where id = '3994e4bc-5e79-4147-be03-35ee88bc4b37';

-- FGI 2 MILHOES (PANIFICACAO ROSA)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 20.95, "cet_am": 1.58, "agencia": "0001", "taxa_aa": 18.44, "taxa_am": 1.42, "titular": "INDUSTRIA E COMERCIO DE PANIFICACAO ROSA", "carencia": true, "valor_iof": 68583.25, "valor_tac": 5900.00, "modalidade": "0216", "conta_debito": "000130348073", "nro_contrato": "00330001300000061330", "saldo_devedor": 2094679.65, "valor_liberado": 2000000.00, "carencia_valores": [30446.76, 29457.66, 30446.76, 30446.76, 30446.76, 27480.87], "data_contratacao": "2025-10-17", "primeira_parcela": "2025-11-17", "saldo_devedor_em": "2026-08-05", "valor_financiado": 2074483.25, "carencia_parcelas": 6, "ultimo_vencimento": "2029-10-17", "juros_ajuste_carencia": 178725.57}'::jsonb where id = 'c6770714-aa97-45e8-961c-36d9fa794a88';

-- FGI 600K (PANIFICACAO ROSA)
update public.extras set meta = '{"banco": "Santander", "cet_aa": 23.71, "cet_am": 1.76, "agencia": "0001", "taxa_aa": 20.98, "taxa_am": 1.60, "titular": "INDUSTRIA E COMERCIO DE PANIFICACAO ROSA", "carencia": true, "valor_iof": 11273.27, "valor_tac": 0, "modalidade": "0216", "conta_debito": "000130348073", "nro_contrato": "00330001300000058220", "saldo_devedor": 528460.25, "valor_liberado": 600000.00, "carencia_valores": [9123.51, 10109.07, 9780.37, 10109.07, 9780.37, 10109.07], "data_contratacao": "2025-02-25", "primeira_parcela": "2025-03-25", "saldo_devedor_em": "2026-08-05", "valor_financiado": 611273.27, "carencia_parcelas": 6, "ultimo_vencimento": "2029-02-25", "juros_ajuste_carencia": 59011.46}'::jsonb where id = '415097ba-8429-4166-abb2-e6d957f2cd2b';

-- ROTHA (QUITADO JUN/2026)
update public.extras set meta = '{"origem": "cadastro_anterior", "status": "quitado", "quitado_em": "2026-06", "sem_contrato": true}'::jsonb where id = '518378ab-d523-4883-b055-ee1d21336bd9';
```

## O ESTACIONAMENTO, que é outro caso

`meta.steps` **sempre sobreviveu** — o formulário de locação tem editor de escalonamento, lê os
degraus ao abrir e os devolve ao salvar. E o `monthly_value` dele **já é 7.000**, igual ao valor
da primeira faixa, então a linha 878 (`outMonthly = sorted[0].value`) não muda nada: o campo
"Valor mensal" fica escondido no modo escalonado, e por isso não pode divergir. Não é bug.

```sql
-- estado em 27/08: monthly_value 7000
-- steps: mar/2026 R$ 7.000 · jun/2026 R$ 10.000 · set/2026 R$ 12.000  (mês 0-indexed: 2, 5, 8)
```

