---
data: 2026-09-16 01:42 UTC
titulo: Calculadora BTS — mockup dentro do app para dois ajustes do PDF: «Rateio» desligado vira faixa «Locatários» (a metragem por player não some) e o cartão Turn Key diz quem é Turn Key (três opções, A recomendada)
estado: MOCKUP — worktree descartável `bts-mockup2` (ramo `bts-mockup2-proposta`, nada commitado), dev server na porta 5176; escolha do Gustavo pendente
resumo: o PDF VP-BTS-1509 com «Rateio» desligado perdeu a construção por player (só existia na tabela) e «PROPOSTA 2 — TURN KEY» lia como se os dois fossem Turn Key quando só a Gaviões é; mockup com a folha real em `tela-teste-bts-proposta-2` — ajuste 1: sem rateio vira faixa «Locatários» (nome · entrega · m²); ajuste 2: A «TURN KEY PARA ACADEMIA GAVIÕES» + «Farmacia segue em Shell» (recomendada — diz os dois fatos no título e mantém os cartões alinhados), B «ACADEMIA GAVIÕES EM TURN KEY», C linha «Entrega» no corpo (desalinha os cartões)
area: ferramentas
tipo: registro
---

# Calculadora BTS — o PDF sem rateio e o Turn Key de um player só (mockup)

## O que o Gustavo viu (VP-BTS-1509.pdf, 15/09 à noite, lido por `pypdf`)

- Com «Rateio entre players» desligado em «Personalizar proposta», a **construção por player sumiu** (1.690 / 200 m²
  só existiam na tabela do rateio); sobrou «Obra — 1.890 m²» e os aluguéis por player.
- «PROPOSTA 2 — TURN KEY» com a Farmacia em Shell: o título afirma Turn Key para o documento inteiro; a ressalva
  existia numa nota de **7,5 px** no cabeçalho do cartão («Turn Key: Academia Gaviões · demais em Shell») — invisível.
  Pedido dele: «esse é digno de mockup».

## O mockup (`src/routes/tela-teste-bts-proposta-2.tsx`, gitignored; worktree `.claude/worktrees/bts-mockup2`)

- Folha real (`BtsPropostaPrint`, `inline`), dados falsos = a simulação do PDF. Controles: rateio ligado/desligado ·
  «como está: some tudo» × «vira faixa Locatários» · título do Turn Key: como está / A / B / C.
  URL: `http://localhost:5176/tela-teste-bts-proposta-2` (config `m4-dev-bts-mockup2` no `.claude/launch.json`).
- **Ajuste 1 — faixa «Locatários»** quando o rateio está desligado e há mais de um player: a mesma `Faixa` que o
  documento de um player só já usa — «Academia Gaviões · Os dois — 1.690 m²», «Farmacia · Shell — 200 m²». «Sem
  rateio» tira chão, vagas, % e taxa; não tira quem são os locatários nem quanto cada um constrói.
- **Ajuste 2 — o cartão Turn Key num documento misto:**
  - **A (recomendada)** — título «PROPOSTA 2 — TURN KEY PARA ACADEMIA GAVIÕES», subtítulo «Chave na mão para
    Academia Gaviões · Farmacia segue em Shell». Diz os dois fatos onde o investidor lê primeiro, sem mexer no corpo:
    os dois cartões continuam alinhados. Custo: nome comprido quebra o título em duas linhas.
  - **B** — «PROPOSTA 2 — ACADEMIA GAVIÕES EM TURN KEY», subtítulo «Farmacia em Shell, como na proposta 1». Diz
    quem, mas perde a descrição «chave na mão · pronto conforme o projeto».
  - **C** — título igual ao de hoje (o próprio defeito) + linha «Entrega: Academia Gaviões Turn Key · Farmacia
    Shell» como primeira linha do corpo; o cartão TK fica mais alto que o Shell (desalinha). Vai para ser descartada.
- Medido (viewport 1100 × 1500): as três renderizam; A e B mantêm os cartões da mesma altura; C não.
- Implementação real, quando ele escolher: texto e PNG recebem o mesmo (faixa «Locatários» no texto como linha
  «LOCATÁRIOS: …», título do cartão TK no PNG e no texto pela mesma função), e a nota de 7,5 px sai.

## Reversibilidade

- Nada commitado; `git worktree remove` + `branch -D` + tirar a entrada do `launch.json`. Porta.

## Decisão e implementação (01:58 UTC) — «A», commit `15d9f423`, ramo `bts-locatarios-e-turn-key-para-quem`

- Gustavo escolheu **A**; a faixa «Locatários» entrou junto (era a única proposta para o ajuste 1).
- `btsExport.ts`: **`entregaMista(e)`** (quem faz TK, quem fica em Shell; null sem mistura) e **`cabecalhoTk(e, solo)`**
  (título e subtítulo do cartão TK, mistos ou não); `notaMisturaTk` saiu. PDF, PNG e texto consomem a regra; no PNG o
  título encolhe até caber (`caber`, mínimo 8 px). Texto: «PROPOSTA 2 — TURN KEY PARA ACADEMIA GAVIÕES» + linha «Chave
  na mão para Academia Gaviões · Farmacia segue em Shell»; plural «seguem». Rateio desligado com mais de um player:
  faixa/bloco «Locatários» (nome · entrega quando diverge · m²) nos três formatos; com um player só, nada.
- Testes: +5 (`entregaMista`, `cabecalhoTk` nos quatro casos, texto misto, texto sem rateio, um player sem rateio).
  Base remedida no `main` depois do PR #11 (`f9976e2d`): **104 / 1518**; depois **104 / 1523**; `tsc` 0; build 0;
  commit extraído por `git archive`: `tsc` 0 · 104/1523.
- Mockup encerrado: servidor 5176 parado, worktree `bts-mockup2` e ramo removidos, entrada tirada do `launch.json`.
- ⏳ Push e PR são do Gustavo; produção a medir (a folha `.bts-print` no DOM: «LOCATÁRIOS» com rateio desligado numa
  cópia; título «TURN KEY PARA …» na Vila Prudente · Opção D/E).

## Publicado — PR #12 (`15d9f423` → `845f4a18`), produção medida (02:07 UTC)

- Esperei 5 minutos depois do merge (a lição do PR #10): a produção abriu limpa, `x-vercel-id: gru1::…`.
- **Vila Prudente · Opção E** (o dado dele, só lido; «Personalizar proposta (4 de 5 blocos)» — rateio desligado): a
  folha no DOM (`.bts-print`) sai «LOCATÁRIOS — ACADEMIA GAVIÕES · OS DOIS 1.690 m² — FARMACIA · SHELL 200 m²» e depois
  «TERRENO»; o cartão «PROPOSTA 2 — TURN KEY PARA ACADEMIA GAVIÕES / Chave na mão para Academia Gaviões · Farmacia
  segue em Shell»; a nota «demais em Shell» não existe mais. «Notas / texto»: «LOCATÁRIOS / — Academia Gaviões:
  1.690 m² · entrega Os dois / — Farmacia : 200 m² · entrega Shell» e o mesmo título e subtítulo. Duas leituras
  (DOM da folha e texto exportado), nada digitado.
- Depois: `main` local avançado; worktree `bts-tk` e ramo local removidos.

## Pendências

- ✅ Escolhido A, implementado, PR #12 mergeado e produção medida (acima).
