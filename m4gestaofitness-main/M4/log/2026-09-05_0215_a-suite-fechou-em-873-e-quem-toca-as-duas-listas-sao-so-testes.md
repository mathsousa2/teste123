---
data: 2026-09-05 02:15 UTC
titulo: A suíte fechou em 873 — e quem toca as duas listas são só testes
estado: EM PREVIEW (L91 + L92), falta publicar
---

- **L92 aplicado** (commit `7e2f0f5e`). Diff lido pelo MCP: **um arquivo, duas mudanças** — o nome
  do teste (`treze` → `doze`), o `notificacao_numero` fora da lista congelada, e o parágrafo novo
  no comentário. **Nada mais.**
- **`bun run test`: 75 arquivos, 873 testes, TODOS passando.** `tsc --noEmit` 0 · `bun run build` 0.
  **O quarto teste vermelho fechou.**

## A resposta do item 5 do aceite, medida

`grep -rn "SEM_CONTRAPARTE\|CAMPOS_COMPARADOS" src` → **três arquivos no total.** Além de
`src/lib/legal/comparacao.ts`, que as define:

- `src/lib/legal/__tests__/comparacao.test.ts`
- `src/lib/legal/__tests__/legalPuro.test.ts`

⭐ **Os dois são de TESTE.** Nenhum arquivo de aplicação importa as listas — só a própria
`comparacao.ts` as usa. **É por isso que o `tsc` não pegou nada e só a suíte pegou:** mudar uma
constante exportada que só testes importam é invisível para o compilador. **A regra fica com número:
mexeu em constante exportada, greppe quem a importa — e conte com achar testes, não código.**

## O que o L91 + L92 deixam no preview

- `notificacao_numero` **saiu** do `SEM_CONTRAPARTE` (12 nomes) e **entrou** em
  `CAMPOS_COMPARADOS` (7 nomes).
- O cadastro do IPTU guarda `meta.dueDate` (data inteira) e `meta.nl`; o `dueDay` virou **derivado**
  da data quando ela existe.
- **Nenhum dado foi preenchido** — as duas linhas de `extras` seguem só com o dia.

## A previsão a conferir depois de publicar

Na ficha `/legal/contratos/9a64bd84-…`, **sem ninguém preencher nada no Finance**:

1. o aviso passa a citar **quatro** campos e «os outros **7**»;
2. o placar continua **«1 de 3 divergem»** — o NL vira `sem_valor` e não entra na conta;
3. `VENCIMENTO DA 1ª` continua **dia 20 × dia 22**;
4. `NÚMERO DA NOTIFICAÇÃO` **para de dizer «o cadastro do Finance não guarda esse dado»**.

⚠️ **Antes de olhar produção: desregistrar o `public/sw.js` e limpar `caches`.**

## Pendências

- ⏳ **Publicar L91 + L92** e conferir a previsão acima.
- ⏳ **`CLAUDE.md`** deve três: *greppe quem importa a constante — e serão testes*; *congelamento de
  lista vale nos dois sentidos*; e o total **873**.
- ⏳ **P3–P6** (⚠️ `app_role` sem `diretor`, 55 policies testam `has_role`).
- ⏳ **Decisões abertas do §8 do desenho** e o aviso de limites em cadeia sem cadastro.
- ⏳ **`dataPT` × `dataDoPapel`** — duplicação declarada no L91.

