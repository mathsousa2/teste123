---
data: 2026-09-15 19:06 UTC
titulo: Leva 2b da DRE por natureza — correções da revisão (10 achados): o banco RECUSAVA o «não tem» (constraint fora de migration; 0059 escrita e aplicada), a bolinha do «não tem» tinha 1,32:1, «Limpar mês» deixava «não tem» fantasma, os editores especiais apagavam o «não tem» vizinho, consulta falhada virava «tudo em branco»; régua em 99 / 1.388
estado: NÃO no main, NÃO commitado — árvore de trabalho do worktree `dre-natureza` (ramo `dre-por-natureza`, HEAD effb9095). Migration 0059 APLICADA em produção (terceiro livro: 20260915190426 · 0059_monthly_entries_origem_aceita_nao_tem), 66 linhas de `monthly_entries` intactas, 0 com origem. tsc 0 · vitest 99 arquivos / 1.388 testes (base da revisão 99 / 1.382 + 6)
resumo: A revisão da leva 2b (duas lentes, design-m4 e dado-e-estado) devolveu 10 achados — 1 bloqueia, 9 corrigir — e os 10 foram corrigidos. O bloqueio era o banco — `monthly_entries_origem_valida CHECK (origem IN ('manual','evo','evo_ajustado'))` recusava o 'nao_tem' que a leva inteira gravava, e essa constraint não estava em nenhum dos três livros (nasceu na era do Lovable, veio no pg_restore de 08/09); a 0059 a traz para o livro com o quarto valor. O brief dizia «sem DDL» e estava errado: a decisão (origem = 'nao_tem') fica, a premissa cai. Os outros nove: cor da bolinha (accent 1,32:1 → muted-foreground 5,64:1), alinhamento da linha de extra, o rolador único do Consolidado, a coluna de totais em 24 px, o texto do campo desabilitado, o parágrafo do ajuste do EVO (e o sky-400 sai), o `origemKey` no «Limpar mês» + `estadoDaLinha` só afirma «não tem» com linha presente em zero, `gravaVizinha` nos editores de Vendas e Royalties, e `isError` das duas consultas com a linha «não foi possível ler…» no lugar da régua.
area: finance
tipo: registro
---

## O bloqueio — o banco recusava o «não tem»

- **Medido** em `pg_constraint` de `public.monthly_entries` (São Paulo, `execute_sql`) antes de tocar em qualquer
  coisa: `monthly_entries_origem_valida CHECK ((origem IS NULL) OR (origem = ANY (ARRAY['manual','evo','evo_ajustado'])))`.
  `upsertEntry` grava `origem: 'nao_tem'` → o Postgres recusaria com «violates check constraint» → o `onError`
  desfaria os dois caches otimistas e mostraria o erro cru no toast. A feature inteira era inalcançável.
- **A constraint não estava em livro nenhum:** `grep origem_valida` em `drizzle/migrations`, `supabase/migrations`
  e `scripts/` = zero; `supabase_migrations.schema_migrations` com `%origem_valida%` ou `%evo_ajustado%` = zero;
  o `drizzle.__drizzle_migrations` parou no id 9 (29/08) e não vê nem 0057 nem 0058. As colunas `origem`,
  `origem_ref`, `valor_origem`, `ajuste_motivo` já existiam em 02/09 (registro 2026-09-02_0015): a constraint é
  da era do Lovable e veio no `pg_restore` de 08/09. **Dívida registrada** (banco.md 4.4): mudança de banco fora
  de migration. A 0059 a traz para o livro.
- **Migration 0059** (`drizzle/migrations/0059_monthly_entries_origem_aceita_nao_tem.sql`, `meta/0059_snapshot.json`
  com `tables: {}` e `prevId` da 0058, entrada 59 no `_journal.json` — diff do journal = 7 linhas, só a entrada):
  `drop constraint if exists` + `add constraint … check (origem is null or origem in ('manual','evo','evo_ajustado','nao_tem'))`.
  CHECK não tem ACL — DROP+ADD não apaga permissão. Porteira nos três arquivos: 0 bloqueio.
- **Aplicada** pelo `apply_migration` (segundo ato) e **remedida**: `pg_get_constraintdef` devolve os quatro
  valores; terceiro livro `20260915190426 · 0059_monthly_entries_origem_aceita_nao_tem`; `monthly_entries` 66
  linhas, 0 com origem — nada tocado.
- **Reversibilidade:** voltar à lista de três valores é um `drop`+`add` — mas só enquanto não houver linha com
  `origem = 'nao_tem'`; depois disso, reverter exige antes decidir o que fazer com esses zeros (não se apaga dado, §4).
- **O brief contra o achado:** o brief dizia «(sem DDL)». Era premissa, não decisão — a decisão é «não tem» =
  `value 0` + `origem 'nao_tem'`, e sem DDL ela não existe (nenhum dos três valores aceites serve, e `NULL` + 0
  é exatamente o «campo apagado» de que o «não tem» precisa se distinguir). A migration honra a decisão.

## Os nove «corrigir», um a um

- **Bolinha do «não tem» invisível** — `bg-accent` `#2a2d34` sobre `--card` `#141518` = **1,32:1**, remedido por
  script WCAG antes de trocar (o mesmo 1,32 que reprova a borda como marca de estado). Agora
  `bg-muted-foreground` `#8b8f99` = **5,64:1**; a de em branco (`--warning`) dá 11,36:1. O mockup carregava o
  accent — herdado, nunca medido. `Ponto.tsx` e a legenda mudam juntos (mesmo componente).
- **Linha de despesa extra desalinhada** — as linhas do SCHEMA e a `CustomLine` ganharam `<Ponto>` (7 px +
  `gap-2`) e a linha de extra não: rótulo 15 px à esquerda. Agora leva o espaçador `<Ponto estado="valor" />`
  e `gap-2` como as outras.
- **Consolidado em 390 px com N+1 rolagens** — cabeçalho de colunas e cada grupo eram `overflow-x-auto`
  independentes com `min-w-[620px]`; depois do primeiro arrasto o cabeçalho parava de descrever as colunas.
  Agora UM rolador em volta de cabeçalho + grupos + faixas, com o `min-w-[620px]` uma vez só no miolo; o
  cartão do grupo volta a `overflow-hidden`; as faixas não têm min-w.
- **Coluna de totais em zigue-zague de 8 px** — total do grupo `pr-2` dentro de `px-4` = 24 px; célula
  «Consolidado» das linhas só com o `px-4` = 16 px; Faixa `pr-6` = 24 px. `pr-2` na última célula e no
  «Consolidado» do cabeçalho: os quatro fecham em 24 px.
- **`CampoNaoTem` desabilitado mandava digitar** — «não tem · digite se houver» com mês fechado / somente
  leitura / linha fora do mês é instrução que a pessoa não pode cumprir (§3). Agora `disabled ? "não tem" :
  "não tem · digite se houver"`, com teste.
- **Hierarquia invertida no `evo_ajustado`** — o EVO conferido e alterado à mão era um chip «EVO*» de 10 px com
  tudo num `title`, enquanto «em branco» tinha bolinha + borda + contagem + barra + frase amarela. Agora o
  parágrafo do mockup sob a linha: «Veio de X e foi ajustado para Y — «motivo» · autor, quando» com
  `border-l-2 border-warning/60`. `renderRow` passou a devolver caixa externa (`px-4 py-1.5`, handlers de
  drag) + grade interna (`grid-cols-[1fr_88px_200px]`) + parágrafo. O que não se sabe se omite (§3): sem
  `valorOrigem` não se inventa o X; sem nome não se imprime uuid. **`getEntriesOrigem` ganhou
  `updatedByNome`** (uma consulta a `profiles.display_name`/e-mail pelos ids distintos; `profiles` é
  self-read ou admin por RLS, então quem não pode ler recebe `null` e a tela omite o autor). A data passa
  `timeZone: "America/Sao_Paulo"` (§5: o servidor roda em UTC). **O `sky-400` saiu do `ChipOrigem`**: o
  chip ajustado usa `border-warning/60` (4,77:1 sobre o card), a mesma cor do parágrafo.
- **«Limpar mês» deixava «não tem» fantasma** — `clearMonth` faz DELETE de tudo, `clearMut.onSuccess` só
  invalidava `entriesKey` e `yearKey`; o mapa de origens (30 s de staleTime) seguia dizendo 'nao_tem' e
  `estadoDaLinha` honrava `origem` antes de olhar se a linha existia. Duas correções: `origemKey` invalidado
  no `onSuccess`, e `estadoDaLinha` só devolve 'nao_tem' com a linha presente **e em zero** — a forma
  estrita, porque `copyPreviousMonth` (`batch.functions.ts`) copia `value` sem tocar `origem`: um número
  diferente de zero sobre 'nao_tem' é valor, o número está lá. Dois testes novos.
- **Editores especiais apagavam o «não tem» vizinho** — `SalesEditor` sempre gravava `taxas`, `RoyaltiesEditor`
  gravava `fpp`; `taxas` em «não tem» + mudar só o bruto → `onChange('taxas', 0)` → 'manual' → volta a em
  branco. Escolhida a forma do cliente: `gravaVizinha(estado, valor)` em `estadoDaLinha.ts` (não grava quando
  a vizinha está em 'nao_tem' e o valor devolvido é 0; valor ≠ 0 é afirmação nova e grava sempre), usada nos
  dois `onSave`. Três testes.
- **Consulta falhada virava «tudo em branco»** — `origens = {}` sem `isError` fazia `estadosDoMes` rodar só
  sobre `direct`: todo «não tem» e todo zero medido pelo EVO viravam em branco, a régua dizia «faltam K» a
  mais e «o EBITDA é teto» aparecia por engano. Agora `isError` das duas consultas → `estados = null`; no
  lugar da régua, «não foi possível ler os lançamentos do mês» ou «… a origem das linhas — a tela não sabe o
  que está em branco e o que é «não tem»» com «tentar de novo» (refetch das duas); `faltam = 0` nos cartões;
  cada linha fica neutra (sem bolinha, sem botão «não tem», sem borda, sem «N sem resposta»).

## Régua

- `bunx tsc --noEmit -p tsconfig.json` = 0.
- `bunx vitest run --root . --dir src` = **99 arquivos / 1.388 testes**. Base da revisão 99 / 1.382; +5 em
  `estadoDaLinha.test.ts` (2 do «não tem» sem linha / com número, 3 de `gravaVizinha`) +1 em `pecas.test.tsx`
  (campo desabilitado) = 1.388, fecha.
- `grep -c tela-teste src/routeTree.gen.ts` = 0 no worktree.
- Nada commitado, nada empurrado (é do Gustavo). Arquivos: `lancamentos.tsx`, `entries.functions.ts`,
  `src/components/finance/dre/{Ponto,NaoTem,ChipOrigem}.tsx`, `src/lib/finance/dre/estadoDaLinha.ts`, os dois
  testes, e os três da 0059.

## O que ficou de fora, com o motivo

- **`copyPreviousMonth` copia `value` sem `origem`** (`batch.functions.ts`): um «não tem» do mês anterior chega
  como `value 0` + `origem NULL` = em branco, e um valor copiado sobre uma linha 'nao_tem' deixa a origem
  velha (por isso a forma estrita em `estadoDaLinha`). Fora do escopo do brief (só `lancamentos.tsx`,
  `entries.functions.ts` e `dre/`); fica como pendência — «precisa em batch.functions.ts».
- **A tela não foi vista renderizada** (sem login para o agente). O que só o navegador prova: a bolinha
  cinza ao lado do nome; o parágrafo do ajuste sob uma linha `evo_ajustado` (hoje não há nenhuma — 0
  linhas com origem); o Consolidado a 390 px rolando inteiro de uma vez; o `CampoNaoTem` desabilitado num
  mês fechado; a linha «não foi possível ler…» com a rede cortada.

## Erro do assistente

- Nenhum ato desfeito nesta passagem. O que quase foi: aceitar «sem DDL» do brief sem remedir o banco — a
  regra que salvou foi a §1 (medir antes de acreditar no relatório): o `pg_constraint` foi lido antes de
  qualquer edição, e a constraint estava lá.
