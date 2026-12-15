---
data: 2026-09-15 22:41 UTC
titulo: Calculadora BTS — o cartão do player só imprime «Turn Key» para quem faz as duas entregas, e passa a dizer a entrega pela régua dos documentos; régua 95/1273 → 95/1277
estado: NÃO no main — ramo `bts-cartao-entrega`, 1 commit (741f7b67) à frente de `origin/main` (14e738d6); preview medido nos três estados, PR é do Gustavo
resumo: o cartão de resultado imprimia «Turn Key: R$ X/mês» para todo player quando o documento tinha o segundo cenário — a Farmacia (só Shell) saía com o próprio aluguel rotulado de Turn Key, porque no cenário TK ela mantém o contrato (custoNoCenario); agora a linha só sai para «Os dois», o player só-TK ganha rótulo «Turn Key» junto do aluguel, e a primeira linha diz «· entrega …» pela mesma régua do PDF/PNG/texto (`mostraEntrega` nasce em bts.ts, três cópias inline viram uma); +4 testes; commit 741f7b67, preview medido nos três estados numa cópia da opção
area: ferramentas
tipo: registro
---

# Calculadora BTS — a linha «Turn Key» que a Farmacia não tinha pedido

## O que o Gustavo viu (produção, 15/09, 19h18 BRT, depois do PR #5)

- Vila Prudente · Opção D, Farmacia com entrega **Shell**, aluguel digitado R$ 30.000: o cartão dela no resultado dizia
  «Turn Key: R$ 30.000/mês (R$ 38/m²)». Pergunta: «Farmacia não está selecionada em Turn Key, por que está mostrando?»
- Eu tinha apontado isso na primeira mensagem da sessão (18h35 UTC) como leitura estranha, não como defeito confirmado.

## Por quê (medido em `ferramentas.bts.tsx:1808` e `bts.ts`)

- O cartão testava só `rTk?.players[i]`: existindo o segundo cenário (Gaviões faz «Os dois»), imprimia a linha para
  **todo** player. No cenário Turn Key a Farmacia **mantém o contrato dela** (`custoNoCenario`: «player que não faz
  aquela entrega mantém o contrato»), então o valor era o mesmo do Shell — e o total Turn Key de cima (R$ 99.328 =
  69.328 da Gaviões + 30.000 dela) está certo. Defeito de rótulo, não de conta.

## As opções (régua da `design-m4`: muda o que a tela diz → até três, com recomendação e motivo)

- **A — só esconder** a linha para quem não faz as duas entregas. Perde: player **só Turn Key** num projeto misto mostra
  o aluguel sem dizer que é Turn Key.
- **B — esconder e dizer a entrega** (recomendada e escolhida): a linha «Turn Key:» só para «Os dois»; a primeira linha
  do cartão ganha «· entrega Shell / Turn Key / Os dois» pela mesma régua que o PDF, o PNG e o texto já usavam; o player
  só-TK ganha rótulo miúdo «Turn Key» em âmbar junto do aluguel. Motivo: sem a entrega no cartão o leitor não fecha o
  total Turn Key de cima com os cartões de baixo, e a tela passa a falar a língua do documento que vai ao investidor.
- Uma terceira («Contrato único (Shell): R$ …») repetia o número — o próprio defeito — e foi descartada antes de ir.

## A mudança (commit `741f7b67`, ramo `bts-cartao-entrega`, worktree `.claude/worktrees/bts-cartao`)

- `bts.ts`: nasce **`mostraEntrega(e)`** = `temCustoProprio(e) || entregas efetivas divergem` — a expressão que estava
  copiada byte a byte em `btsExport.ts:129`, `btsPng.ts:332` e `BtsPropostaPrint.tsx:346`; as três passam a consumi-la
  (`import { mostraEntrega as mostraEntregaDoc }`), sem mudar comportamento.
- Cartão: «Turn Key:» só com `p.entrega === "ambas"`; rótulo «Turn Key» quando `p.entrega === "turnkey"` e o cenário
  principal não é TK (`!primarioEhTk(e)`); «· entrega {rotuloEntrega(p.entrega)}» quando `mostraEntrega(e)`.
- Rótulo: `text-[10px] uppercase tracking-[0.18em] font-semibold`, cor `C.ambar` (#E0B14F) sobre o cartão (#22262B) —
  **7,7:1**, acima dos 4,5:1; nenhuma cor nova, os tokens são os que o cartão já usava.
- Testes: +4 em `bts.test.ts` sobre `mostraEntrega` (herdam tudo → false; «Os dois» × Shell → true; custo próprio →
  true; só-TK num projeto Shell → true).

## Régua

- `tsc` 0 · **95 / 1277** (era 95 / 1273, +4) · `bun run build` 0 · routeTree sem `tela-teste`.
- Commit extraído por `git archive` numa pasta limpa: `tsc` 0 · 95/1277.

## Medido no preview (`m4-repo-git-bts-cartao-entrega-…`, login do Gustavo na aba, `x-vercel-id: gru1::…`)

- Vila Prudente · Opção D (dado dele, só lido): Gaviões «Construção 1.620 m² · ocupa 660 m² … · **entrega Os dois**» +
  «Turn Key: R$ 69.328/mês (R$ 33/m²) · taxa 0,80% a.m.»; Farmacia «… · **entrega Shell**», R$ 30.000/mês, **sem** linha
  Turn Key. As únicas outras ocorrências de «Turn Key:» são os três cartões de cima (R$ 11.632.000 · R$ 99.328 ·
  R$ 11.919.360). Duas leituras (DOM por JS e screenshot).
- Terceiro estado numa **cópia** («Duplicar» → Opção E, apagada no fim; lista de volta a 9, Opção D intacta em
  R$ 10.336.000 · R$ 88.684/mês): Farmacia posta em «Turn Key» → cabeçalho «TURN KEY R$ 32.276/mês» (rótulo 10 px,
  `rgb(224, 177, 79)`), «· entrega Turn Key», investimento R$ 3.191.000 (obra 1.941.000 = 300 × 2.950 + 1.056.000),
  sem linha «Turn Key:». Screenshot conferido.

## Reversibilidade

- `git revert 741f7b67`; nada gravado muda de forma; nenhuma migration. Porta.

## Erro do assistente

- Na primeira leitura da lista de opções cliquei o botão «Projetos (4)» pelo `ref` duas vezes e a página recarregou
  (splash) — a primeira leitura depois disso ainda era o DOM antigo; só a segunda, por coordenadas depois do splash,
  valeu. É o que `tela.md` diz: leitura sob splash devolve o DOM antigo.

## Publicado — PR #6 mergeado pelo Gustavo, produção medida (22:45 UTC)

- **PR #6** (`bts-cartao-entrega` → `main`), 2 checks, merge commit **`d1c7f6bf`** em `origin/main` (`741f7b67` é
  ancestral). Vercel publicou sozinha.
- Produção `m4gestaofitness.com.br/ferramentas/bts`, `x-vercel-id: gru1::gru1::ktqxp-…`, Vila Prudente · Opção D lida
  duas vezes (DOM por JS e screenshot): Gaviões «… (68,8% do rateio) · entrega Os dois» + «Turn Key: R$ 69.328/mês
  (R$ 33/m²) · taxa 0,80% a.m.»; Farmacia «… (31,3% do rateio) · entrega Shell», R$ 30.000/mês, sem linha Turn Key; as
  outras ocorrências de «Turn Key:» são só os três cartões de cima. Nada digitado em produção.
- Depois: `main` local avançado; worktree `bts-cartao` e ramo local removidos (o remoto fica para o «Delete branch»).

## Pendências

- ✅ PR #6 mergeado pelo Gustavo; `d1c7f6bf` NO AR, medido em produção (acima).
- ⏳ Continua aberta a decisão do rateio assumido do estacionamento: «igual» × ocupação do terreno (68,8 / 31,3).
