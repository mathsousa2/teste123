---
data: 2026-09-01T16:38:00Z
titulo: O prompt do coletor de check-ins — ler o código antes achou o terceiro zero silencioso do projeto
estado: PROMPT ESCRITO, nada aplicado
---

Resposta do Gustavo à ordem proposta, inteira: **"ok vamos"** — o coletor de check-ins.

Antes de escrever uma linha do prompt, li `evo.functions.ts`, `evoScan.ts`, `evoCatalogo.ts` e,
por subagente, as **1.381 linhas** de `integracao-evo.tsx`. As três armadilhas abaixo **não
apareceriam em nenhuma medição** — só na leitura.

#### 🔴 Armadilha 1: a lista vem em `list`, e o varredor do projeto não sabe ler `list`

`scanReceivables` lê a página assim:

```ts
const page: any[] = Array.isArray(r.body) ? r.body : (r.body?.data ?? r.body?.items ?? []);
```

O endpoint de agregador responde `{"total":25340,"list":[…]}`. **`list` não está nessa linha.**
Quem copiar o varredor recebe `page = []`, o laço lê isso como *"fim real da lista"*, e a
importação termina **com sucesso, sem erro, e zero linhas gravadas**.

> ⭐ **Seria o terceiro zero silencioso deste projeto**, e os três têm a mesma forma: o PostgREST
> cortando em 1.000 linhas sem avisar (R$ 96.795,86 a menos no DRE), o `startDate` inventado que
> fazia o filtro ser ignorado, e agora este. **A família toda é "a leitura devolveu vazio e o
> código interpretou vazio como resposta".** O prompt manda: se `list` não existir, **devolver o
> corpo cru em vez de zero.**

#### ⭐ Armadilha 2 virou a melhor ferramenta do prompt: este endpoint devolve `total`

O `/api/v1/receivables` não diz quantos itens existem — por isso o varredor só sabe que acabou
quando a página volta vazia. **Este diz.** Guardando o `total` da primeira página, a conferência
deixa de depender do laço. É a primeira vez neste projeto que uma importação tem prova de
completude vinda da própria fonte.

⚠️ **A formulação do aceite continha o defeito que apareceu depois** — "linhas gravadas" ficou
ambíguo e a ambiguidade foi parar no código. Está registrado no arquivo da conferência do 54.

#### ⚠️ Armadilha 3: não sabemos se a chave de uma unidade enxerga só ela — e não vamos adivinhar

A importação de recebíveis **filtra por `idBranchMember`** justamente porque a chave enxerga mais
de uma filial. No endpoint de check-in não sabemos, e errar para qualquer lado é caro: filtrar de
menos triplica dinheiro entre unidades, filtrar de mais some com check-in pago.

**Decisão de desenho:** não mandar `IdBranch`/`IdBranchOrigin`/`CheckinBranchIds`, não descartar
linha nenhuma, gravar `origin_branch_id` **e** `checkin_branch_id`, e **devolver o histograma de
filiais na resposta**. **A primeira importação responde a pergunta em vez de a gente supor.**

> ⭐ **Consequência de modelagem, escrita na migration:** a coluna `unit_id` significa **a chave
> que leu**, não a unidade onde o check-in aconteceu. Quem diz onde aconteceu é
> `checkin_branch_id` — e é nele que as auditorias vão juntar, não no `unit_id`.

#### A chave de deduplicação: o retorno não tem `idCheckin`

`CheckinResponseItemViewModel` não traz id de check-in. Em vez de inventar chave, **procurei
precedente no próprio projeto e ele existe**: `banco_transacoes` tem `hash_dedupe text` calculada
em código, com `UNIQUE (conta_id, hash_dedupe)` — e já se provou (a última execução do extrato
registrou *"2 nova(s) · 61 repetida(s)"*).

Copiei a forma: **`hash_dedupe` + `UNIQUE (unit_id, hash_dedupe)`**, montado de
`id_member · id_prospect · checkin_branch_id · checkin_date · checkin_time · aggregator`.
O aceite exige `count(*) = count(distinct hash_dedupe)`, **e o prompt proíbe o agente de trocar a
chave sozinho se der diferente** — é para ele contar, não consertar.

#### A conta que o prompt precisa dizer em voz alta

25.340 check-ins a `Take=200` são **~127 requisições**; a 1,7s de espaçamento, **~218 segundos**.
O `BUDGET_MS` do projeto é **100.000**. Logo:

> **Um mês de uma unidade vem parcial por construção e vai precisar de duas ou três
> continuações. Isso é o esperado, não é bug** — e o prompt manda **não** contornar aumentando o
> orçamento, porque `BUDGET_MS`, `MAX_ITEMS` e `RATE_INTERVAL_MS` são compartilhados com a
> importação de recebíveis, que está em produção alimentando o DRE.

Por isso o escopo cria **`src/lib/integrations/evoCheckins.ts` novo** e declara **`evoScan.ts`
intocável** — em vez de generalizar o varredor existente.

#### 🔴 O ponto da tela que quebraria em silêncio

Na rota, o diálogo de confirmação decide por **`const isRec = confirmacao.tipo === "recebiveis"`**
(linha 1323) sobre uma união de **dois** casos. Acrescentar um terceiro tipo sem mexer nisso faz o
diálogo do check-in **dizer "vendas"** — texto errado num botão que apaga e regrava um mês.
Nomeado no prompt como ponto obrigatório.

#### ⚠️ Erro meu, achado na conferência do próprio prompt

Escrevi o escopo com `supabase/migrations/`. **As migrations deste projeto moram em
`drizzle/migrations/`**, com SQL à mão, `meta/NNNN_snapshot.json` e uma entrada no
`meta/_journal.json`. O maior índice era **0009**. Corrigido antes de mandar, com o aviso de que
**se a 0010 já existir quando o agente chegar, ele use a seguinte e diga qual usou** — porque a
outra conversa está viva no mesmo repositório. **O aviso foi necessário de verdade:** o Legal
levou a 0010 entre o prompt e a build.
