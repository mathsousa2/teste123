---
data: 2026-09-16 03:15 UTC
titulo: Calculadora BTS — mockup «conta do todo»: sem ocupação informada, o aluguel de cada player é dado (não taxa × investimento assumido) e o retorno é do investimento inteiro; o achado por trás — o aluguel digitado na mesa muda sozinho quando a base muda
estado: MOCKUP — worktree descartável `bts-mockup3` (ramo `bts-mockup3-conta-do-todo`, nada commitado), dev server na porta 5176; decisão do Gustavo pendente
resumo: mockup `tela-teste-bts-conta-do-todo` com dois estados — «como está hoje» (taxa por player sobre investimento rateado pela construção) e «conta do todo» (cartão do player só com construção, ocupação opcional e o aluguel digitado; resultado com yield/cap do investimento inteiro; cartões sem investimento/taxa por player; folha com «Locatários» mesmo com rateio ligado); o achado: o aluguel hoje é DERIVADO (taxa gravada × investimento), então o 34.485 que ele digitou virou 76.850 quando o terreno entrou na base — «aluguel como dado» resolve isso em qualquer modo
area: ferramentas
tipo: registro
---

# Calculadora BTS — «conta do todo», o mockup, e o aluguel que muda sozinho

## O que é

- Quando ninguém informa a ocupação do terreno, o rateio por player é suposto (pela construção, desde o PR #10, e a
  tela já diz isso). Todos os números por player que dependem desse rateio — investimento, terreno, taxa embutida,
  retorno — são consequência da suposição. «Conta do todo» é: nesse caso, **não fingir conta por player**: o cartão do
  player pede só construção (ocupação opcional) e o **aluguel da mesa**; o resultado mostra investimento total, aluguel
  total e yield/cap **do investimento inteiro** (que não dependem de rateio — provado por teste no PR #10); os cartões
  por player ficam com construção, aluguel, R$/m², Turn Key e contrato; a folha traz «Locatários» mesmo com o bloco
  «Rateio» ligado, sem coluna de taxa por player.

## O achado por trás (medido no mockup com o motor de hoje)

- O aluguel por player **não é dado gravado: é derivado** — o que se grava é a `taxa`, e `aluguel = investimento ×
  taxa`. A «conta inversa» converte o número digitado em taxa sobre o investimento daquele momento. Em Vila das Mercês
  ele digitou R$ 34.485 com o terreno fora da conta (base R$ 3.630.000 → 0,95 %); quando o terreno entrou pela
  construção (PR #7/#10), a mesma taxa sobre R$ 8.089.459 virou **R$ 76.850/mês** — e o Player 2, digitado em
  R$ 26.000 sobre R$ 440.000 (5,91 %), virou R$ 57.950. **O número negociado mudou sem ninguém digitar nada.**
  Isso vale em qualquer modo, não só sem ocupação: mudar construção, custo de obra ou terreno move o aluguel digitado.
- Consequência de desenho: «aluguel como dado» (campo `aluguel` por player, gravado; taxa passa a ser derivada e
  exibida) é o remédio — e é o que a «conta do todo» precisa de qualquer forma, porque sem rateio não há base para
  taxa por player.

## O mockup (`src/routes/tela-teste-bts-conta-do-todo.tsx`, gitignored; worktree `.claude/worktrees/bts-mockup3`)

- URL `http://localhost:5176/tela-teste-bts-conta-do-todo` (config `m4-dev-bts-mockup3` no `.claude/launch.json`),
  sem login; dados falsos = Vila das Mercês com ocupação em branco e aluguéis da mesa (34.485 / 49.500 TK / 26.000).
- Interruptor «Como está hoje» × «Conta do todo». Cartão do player e resultado copiam a marcação da tela (as peças da
  rota não são componentes exportados); a folha é a `BtsPropostaPrint` real com uma prop de mockup (`mockContaDoTodo`)
  que força «Locatários» — os aluguéis na folha ainda saem do motor de hoje (a folha não recebe aluguel digitado), e
  o mockup diz isso na legenda.
- Medido (1100 × 1600): «conta do todo» — cartões com construção, ocupação opcional (dica «vazio = conta do todo: o
  terreno não é rateado por player») e aluguel(éis); resultado R$ 9.070.000 · **R$ 60.485/mês** · yield 0,67 % · cap
  8,0 / 8,3 % (TK 0,73 % · 8,7 / 9,1 %); nota «Conta do todo — ocupação não informada: o terreno não é rateado por
  player; o retorno acima é do investimento inteiro»; cartões sem investimento/taxa. «Como está hoje» — taxa e conta
  inversa, aluguéis derivados 76.850 / 57.950, R$ 134.800/mês, yield 1,49 %.

## Opções para a decisão

- **1 — Conta do todo automática + aluguel como dado (recomendada):** ocupação em branco em todos → o modo entra
  sozinho, como o Gustavo descreveu («o motor não precisa calcular o rateio»); o aluguel digitado passa a ser gravado
  (`aluguel` por player, com o TK), a taxa é derivada — e isso conserta o aluguel que muda sozinho em todos os modos.
  Custo: campo novo no jsonb (normalize com migração na leitura: taxa gravada × investimento de hoje vira o aluguel
  inicial), motor lendo `aluguel` quando existir, tela e documentos. Maior das três; a mais honesta.
- **2 — Só esconder:** ocupação em branco → some investimento/taxa por player da tela e da folha; a taxa continua o
  dado e o aluguel continua derivado (e continua mudando sozinho). Barata; o defeito de fundo fica.
- **3 — Interruptor explícito** «Rateio do terreno: por ocupação / conta do todo» em vez de inferir do campo vazio.
  Mais um controle; com ocupação digitada o interruptor não faz sentido. Descartável, a não ser que ele queira a conta
  do todo MESMO com ocupação informada.

## Reversibilidade

- Nada commitado; `git worktree remove` + `branch -D` + tirar a entrada do `launch.json`.

## Decisão (03:30 UTC): só o essencial — o aluguel digitado é o dado; commit `5aeb1689`, ramo `bts-aluguel-como-dado`

- O Gustavo não viu sentido no «modo»; a pergunta dele («mas a conta inversa grava o aluguel») levou à medição:
  `CampoAluguelInverso` convertia o número em taxa na hora (`onTaxa(taxaEmbutida(digits, investimento))`) e
  `BtsPlayer` não tinha campo de aluguel — parecia gravado porque investimento × taxa devolvia o mesmo número
  enquanto a base não mudava. Explicado sem jargão, ele disse «sim» para gravar o aluguel e derivar a taxa.
- Feito: `BtsPlayer.aluguel` / `aluguelTurnKey` (null = sai da taxa, como antes); `aluguelNoCenario` +
  `resolverCenario`; `calcularBts` usa o aluguel gravado e deriva `taxa` e `retornoAno`; `aluguelFixo` no resultado;
  normalize (≥ 0); tela — conta inversa grava aluguel, slider grava o aluguel que a taxa dá hoje, «Taxa no Turn Key»
  idem, taxas exibidas do resultado; documentos — `taxaCelula` lê a taxa efetiva do resultado. Aparência igual.
- Vila das Mercês no teste: 34.485 gravado → com o terreno na base a taxa cai para 0,43 % e o aluguel fica; tirar o
  terreno da conta não mexe no 34.485.
- Projetos antigos seguem pela taxa até ele digitar o aluguel (ou mexer no slider) uma vez em cada opção — não há
  como recuperar o número original que a taxa apagou.
- Testes: +7. Régua **104/1523 → 104/1530**; `tsc` 0; build 0; commit verificado do `git archive`.
- Mockup «conta do todo» encerrado (servidor 5176 parado, worktree e ramo removidos, entrada tirada do `launch.json`);
  o modo em si fica na estante — o essencial dele entrou.
- ⏳ Push, PR e produção são do Gustavo (medir: digitar aluguel numa cópia, mudar o terreno, ver o aluguel ficar).

## Publicado — PR #14 (`5aeb1689` → `2d6b98ba`), produção medida (03:56 UTC)

- Mergeado com «1 of 2 checks passed» (o preview da Vercel ainda construía; não é falha). Esperei ~6 min.
- Medido no **Cálculo avulso** (estado local, nada gravado em projeto): conta inversa abre com a frase nova
  («digite o valor da mesa — ele fica; a taxa é a consequência»); digitei **R$ 30.000** sobre R$ 4.000.000 → taxa
  0,75 % · 9,4 % a.a.; mudei o valor do terreno de R$ 2.000.000 para R$ 3.000.000 (investimento R$ 5.000.000) →
  **o aluguel ficou R$ 30.000** e a taxa caiu para 0,60 % · 7,4 % a.a. (cartão «Taxa 0,60% a.m. = retorno de 7,4%»).
  Antes daria R$ 37.500. Devolvi o avulso ao padrão (2.000.000 / 40.000).
- `main` local avançado; worktree `bts-aluguel` e ramo local removidos.

## Pendências

- ✅ Decidido, feito, PR #14 mergeado e produção medida (acima). O «modo conta do todo» fica na estante.
