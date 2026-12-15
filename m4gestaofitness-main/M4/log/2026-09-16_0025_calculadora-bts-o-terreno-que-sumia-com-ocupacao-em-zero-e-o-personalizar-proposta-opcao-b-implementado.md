---
data: 2026-09-16 00:25 UTC
titulo: Calculadora BTS — o terreno que sumia da conta com ocupação em 0 (R$ 5.000.000 fora, Vila das Mercês) entra pela construção; e «Personalizar proposta» (opção B) implementado — três commits empilhados no ramo `bts-o-que-vai-na-proposta`, régua 95/1293
estado: NÃO no main — ramo `bts-o-que-vai-na-proposta` (145c6ad3) sobre `bts-terreno-sem-ocupacao` (c60a324b) sobre `bts-colunas-sem-informacao` (218577c0, já em origin); base `origin/main` d1c7f6bf; tela NÃO medida (preview exige login)
resumo: terceiro «não sei» → «não tem» do dia — dois players com ocupação 0 e sem estacionamento davam rateio 0/0 e «terreno R$ 0» (a regra «0 = construção» só existia no normalizeEntrada, não no motor); agora `terrenoLojaEfetivo` vale na sessão viva, com placeholder, dica e nota (+4 testes); o Gustavo escolheu a opção B do mockup e ela entrou de verdade — `BtsDocumento` gravado na opção, PDF/PNG/texto obedecem, «Ocultar remuneração» migra na leitura, painel recolhido em Exportar (+7 testes); 95/1286 → 95/1293; push, PR e medição pendentes
area: ferramentas
tipo: registro
---

# Calculadora BTS — o terreno que sumia, e o «Personalizar proposta» de verdade

## A pergunta (Vila das Mercês · Opção A, 15/09, 21h13 BRT): «por que o valor do terreno não entra no investimento?»

- Terreno 1.296 m² a R$ 5.000.000; Academia 1.650 m² e Player 2 200 m², os dois com **«Ocupação do terreno» em 0**,
  sem estacionamento. Resultado: «terreno R$ 0 + obra R$ 4.070.000», Player 2 com 5,91 % a.m. sobre R$ 440.000.
- Causa, medida em `calcularBts`: o terreno é rateado pela ocupação; com todos em 0, `somaOcupacao = 0` →
  `pctTerreno = 0` para todos → R$ 5.000.000 fora da conta, sem aviso. A regra «0 = construção» **já existia** — em
  `normalizeEntrada` (`terrenoOcupado: Number(o.terrenoOcupado) || construcao`), ou seja, ao recarregar o projeto o
  campo voltava a 1.650/200 e o terreno reaparecia. Na sessão viva bastava limpar o campo. Mesma família dos três
  defeitos anteriores: «não sei» virando «não tem» — e a regra na camada errada (normalizador, não motor).

## O conserto (commit `c60a324b`, ramo `bts-terreno-sem-ocupacao`)

- `bts.ts`: **`terrenoLojaEfetivo(p)`** = o informado, ou a construção; o motor usa; o resultado ganha `terrenoLoja` e
  `ocupacaoAssumida` por player e no total. A célula do rateio nos três formatos vira `p.terrenoLoja`; a coluna
  continua saindo só quando alguém informou (`colunasRateio`).
- Tela: o campo «Ocupação do terreno» mostra a construção como placeholder e «vazio = a construção (1.650 m²)»; nota
  neutra no resultado: «Ocupação do terreno não informada — entrou a construção: Academia 1.650 m², Player 2 200 m².
  Preencha para mudar o rateio do terreno.» Player sozinho não muda (100 %).
- Vila das Mercês com a regra: terreno inteiro entra, 89,2 % / 10,8 % (1.650 : 200) → R$ 4.459.459 / R$ 540.541.
- Efeito colateral aceito: com a construção (soma dos pavimentos) no lugar do chão, um prédio de dois andares pode
  «exceder o terreno» — o aviso existente acende; é a regra que o reload já aplicava.
- Testes: +4; dois esperados do PDF de 15/09 corrigidos (o rateio 50/50 vinha das vagas assumidas; com a construção
  entrando é 74,7 / 25,3). Régua 95/1282 → **95/1286**.

## «Personalizar proposta» — opção B escolhida e implementada (commit `145c6ad3`, ramo `bts-o-que-vai-na-proposta`)

- `bts.ts`: `BtsDocumento` (rateio · terreno · taxaERetorno · sistemaConstrutivo · obraPorPlayer · fotos),
  `DOCUMENTO_PADRAO` (tudo ligado), `BLOCOS_DOCUMENTO` (rótulo e dica, na ordem da tela), `documentoDe(e)`.
- `btsProjeto.ts`: normalize aceita só booleanos conhecidos; **o antigo «Ocultar remuneração» migra na leitura** para
  `taxaERetorno: false` quando não há `documento` gravado (só quando valia: terreno do investidor). Nada muda no banco;
  `ocultarRemuneracao` não se grava mais (fica no tipo como `@deprecated`).
- `modoDiscreto(e)` passa a ser `!documentoDe(e).taxaERetorno` — para qualquer origem de terreno; no texto, as linhas
  de yield/cap que só olhavam `proprio` passam a respeitar o discreto também.
- PDF, PNG e texto obedecem aos seis blocos; «Sistema construtivo» some da linha e da coluna; «Obra por player» some do
  cartão; fotos só existem no PDF.
- Tela: o interruptor «Não mostrar taxa e retorno na proposta» sai de «Do investidor»; entra em Exportar o link
  «Personalizar proposta (N de M blocos)» — âmbar quando há bloco desligado — que abre a grade de caixinhas (mesma
  marcação do mockup; «Fotos» só conta com foto anexada). Gravado na opção pelo mesmo `set` de tudo.
- Testes: +7 (`documentoDe`, normalize, migração do legado nas três combinações, texto com cada bloco desligado).
  Régua **95/1293**; `tsc` 0; `bun run build` 0; commit extraído por `git archive` em pasta limpa: `tsc` 0 · 95/1293.

## Os três commits estão empilhados

- `218577c0` (colunas sem informação, já em `origin`) ← `c60a324b` (terreno) ← `145c6ad3` (personalizar). Um push do
  ramo de cima e um PR só resolvem os três; se o PR da parte 1 já estiver aberto, o de cima o contém.
- ⏳ **Tela NÃO medida**: preview exige login numa origem nova. Medir depois do push, logado: Vila das Mercês · Opção A
  com «terreno R$ 5.000.000», a nota da ocupação, o placeholder 1.650/200; em Exportar o link «Personalizar proposta
  (5 de 5 blocos)», desligar «Rateio» e ler «Notas / texto» sem «RATEIO ENTRE PLAYERS» e o `.bts-print` (o portal fora
  da tela existe no DOM — `document.querySelector('.bts-print').innerText`) sem a tabela.

## Mockup — encerrado

- Servidor 5176 parado, worktree `bts-mockup` e ramo `bts-mockup-proposta` removidos, entrada tirada do
  `.claude/launch.json`. As edições de mockup em `BtsPropostaPrint`/`btsExport` morreram com o worktree; a
  implementação real não usa o `inline` nem o `documento` por prop — lê `documentoDe(e)`.

## Reversibilidade

- Cada commit reverte sozinho; nenhuma migration; dado gravado não muda de forma (o `documento` só nasce quando o
  Gustavo mexe numa caixinha; `ocultarRemuneracao` antigo segue no jsonb até a opção ser regravada). Portas.

## Erro do assistente

- Nenhum que tenha custado nesta parte. O aviso que eu mesmo dei duas vezes («ocupação 0 + subsolo zera o terreno»)
  virou pergunta dele com R$ 5.000.000 fora — devia ter proposto o conserto junto com o do estacionamento, quando a
  forma era a mesma.

## Publicado — PR #7 mergeado pelo Gustavo (só com o título, e basta: a história está nos commits), produção medida (00:35 UTC)

- **PR #7** (`bts-o-que-vai-na-proposta` → `main`, os três commits), merge **`061102e0`**. Depois disso o `main` recebeu
  ainda o **PR #8** (`dre-por-natureza`, de outra sessão) → `02a08dd4`; a suíte no main passou a **103 / 1502**.
- Produção `m4gestaofitness.com.br/ferramentas/bts`, `x-vercel-id: gru1::…`, «Personalizar proposta (5 de 5 blocos)»
  presente já no cálculo avulso (prova do build novo).
- **Vila das Mercês · Opção A** (o dado dele, só lido): ele já tinha preenchido 648 / 648 m² — terreno R$ 5.000.000
  dentro, 50/50, total R$ 9.070.000, sem nota (nada assumido).
- Numa **cópia** (Opção B, apagada no fim; lista voltou a 1 opção): campos limpos → «Ocupação: 1.850 de 1.296 m²
  (142,7%)», placeholders 1.650 / 200 com dica, nota «Ocupação do terreno não informada — entrou a construção: Academia
  1.650 m², Player 2 200 m²», aviso «ocupam 1.850 m², mais que os 1.296 m²», terreno R$ 5.000.000 dentro, rateio
  89,2 % / 10,8 % (R$ 4.459.459 / R$ 540.541), total R$ 9.070.000 — os números dos testes.
- «Personalizar proposta» na mesma cópia: painel abre com as seis caixinhas («Fotos» desligada e desabilitada — sem
  foto); desligando «Rateio entre players» → link vira «(4 de 5 blocos)» em âmbar (`rgb(224, 177, 79)`), a folha do PDF
  (`.bts-print` no DOM) perde «Rateio entre players» e vai da capa ao «TERRENO», «Notas / texto» sai sem «RATEIO ENTRE
  PLAYERS». **Recarregada a página e reaberta a cópia: «4 de 5 blocos» persistiu** (gravado no jsonb da opção).
- 🔴 Achado na mesma medição: **ao recarregar, os campos de ocupação voltaram preenchidos (1.650 / 200)** — o
  `normalizeEntrada` trocava 0 por construção ao carregar, então o «assumido» virava «informado»: a nota some e a
  coluna «Terreno ocupado (loja)» volta ao PDF como se alguém tivesse digitado. Números iguais, semântica errada.
  Consertado em **`fcdfac99`**, ramo `bts-ocupacao-zero-sobrevive-ao-reload` sobre `02a08dd4`: o normalizador deixa 0
  em 0; quem assume é o motor. +2 testes, **103/1504**, `tsc` 0, build 0, commit verificado do `git archive`.
  ⏳ Push e PR são do Gustavo.

## Publicado — PR #9 (`fcdfac99` → `8282a282`), produção medida (00:43 UTC)

- Produção `m4gestaofitness.com.br`, `x-vercel-id: gru1::…`. Numa **cópia** de Vila das Mercês · Opção A (apagada no
  fim; lista voltou a 1 opção): campos de ocupação limpos → placeholders 1.650 / 200, nota, PDF sem a coluna do terreno
  («PLAYER · CONSTRUÇÃO · % DO RATEIO · ENTREGA · TAXA A.M.»); **página recarregada e cópia reaberta: os campos
  continuam vazios**, com placeholder, dica e nota, terreno R$ 5.000.000 dentro, 89,2 / 10,8, e a coluna continua
  fora do PDF. O assumido sobrevive ao reload.

## Pendências

- ✅ PR #7 e PR #9 mergeados, produção medida nos dois (acima).
- ⏳ Decisão pendente: rateio assumido do estacionamento «igual» × terreno; agora o terreno assume pela construção — as
  duas suposições convivem e podem divergir de propósito (vaga não segue área construída).
