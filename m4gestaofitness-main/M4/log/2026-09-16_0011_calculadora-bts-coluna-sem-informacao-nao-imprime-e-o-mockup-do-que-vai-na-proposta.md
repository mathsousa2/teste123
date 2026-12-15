---
data: 2026-09-16 00:11 UTC
titulo: Calculadora BTS — coluna do rateio que ninguém informou não se imprime (PDF, PNG, texto pela mesma régua; 95/1282) e o mockup «o que vai na proposta» em duas opções, dentro do app
estado: NÃO no main — ramo `bts-colunas-sem-informacao`, 1 commit (218577c0) à frente de `origin/main` (d1c7f6bf); mockup em worktree descartável `bts-mockup`, dev server na porta 5176, nada commitado dele
resumo: o PDF de 15/09 (20h56) saiu com «Terreno ocupado (loja) 0 m²» nos dois players e o texto dizia «ocupa 563 m² + estac 563 m²» — três formatos, duas regras; `colunasRateio` (bts.ts) some com a coluna que todo player deixou em zero e `terrenoLojaDe` dá o chão cru nos três; +5 testes, 95/1282, commit 218577c0; PDF conferido número a número (bate); mockup `tela-teste-bts-proposta` com opção A (caixinhas na seção Exportar) e B (recomendada — «Personalizar proposta» recolhido), a folha real obedecendo aos blocos
area: ferramentas
tipo: registro
---

# Calculadora BTS — a coluna «0 m²» que ninguém informou, e o mockup do filtro da proposta

## O PDF de 15/09 (`~/Downloads/BCLASS/VilaPrudente-BTS-15:09.pdf`, 1 página, lido por `pypdf`)

- **Bate número a número** com o motor: obra Shell R$ 4.236.750 (1.890 × 2.200 + 1.125 × 70), Turn Key R$ 5.588.750
  (1.690 × 3.000 + 200 × 2.200 + 78.750), terreno 48,6 % / 41,7 %, R$ 27 e R$ 32/m² sobre 3.015 m² (construção + vagas),
  yield 1,00 % / 0,99 %, cap 11,9 / 12,6, contratos R$ 9.840.000 e R$ 11.400.000 (= 82.000 e 95.000 × 120).
- A pergunta «de onde saiu os 11 milhões»: R$ 95.000 × 120 — Gaviões R$ 65.000 (Turn Key digitado) + Farmacia R$ 30.000
  (só faz Shell, mantém o contrato). «Turn Key» no resumo é o cenário do documento, não a entrega de cada player.
- O que estava errado: a tabela de rateio imprimia **«Terreno ocupado (loja) 0 m²»** nos dois players — o campo que ele
  deixou vazio virando afirmação ao investidor — e os 563 m² de vaga eram a suposição de rateio igual, que sozinha
  (estacionamento térreo) fabricava o 50/50 do terreno. E o **texto** dizia «ocupa 563 m² + estac 563 m²» para o mesmo
  caso, porque `p.ocupacaoTerreno` já soma as vagas térreas, enquanto PDF e PNG mostravam o chão cru. Mesma família
  dos dois defeitos de 15/09: «não sei» impresso como «não tem» — e três formatos com duas regras.

## Parte 1 — feita: coluna sem informação não se imprime (commit `218577c0`, ramo `bts-colunas-sem-informacao`)

- `bts.ts`: **`colunasRateio(e, r)`** — a coluna do terreno só sai se algum player informou ocupação; a de estacionamento
  só se há vaga (informada ou assumida); **`terrenoLojaDe(e, i)`** é o chão cru da loja, o mesmo valor nos três formatos.
  «% do rateio» continua sempre: é a chave da tabela.
- PDF (`BtsPropostaPrint.tsx`), PNG (`btsPng.ts`) e texto (`btsExport.ts`) consomem a régua. Texto: «ocupa X m² + estac
  Y m²» com o chão cru; sem ocupação vira «estac Y m²».
- Testes: +5 em `bts.test.ts` — `colunasRateio` nos quatro casos e `textoBts` sobre a simulação do PDF («— Academia
  Gaviões: 1.690 m² · estac 563 m² · 50,0% do rateio · taxa 0,90% / 0,91% a.m. · entrega Os dois») e sobre a de 15/09
  com ocupação («ocupa 660 m² + estac 480 m² · 59,4% do rateio»).
- Régua: `tsc` 0 · **95 / 1282** (era 95 / 1277) · `bun run build` 0 · routeTree sem `tela-teste`. Commit extraído por
  `git archive` numa pasta limpa: `tsc` 0 · 95/1282. ⏳ Push, preview e PR são do Gustavo.

## Parte 2 — o filtro «o que vai na proposta»: opinião e mockup

- Opinião dada: sim, mas **por bloco e gravado na opção**, não por coluna e não só na hora do clique — o app já tem um
  filtro assim («Ocultar remuneração», `ocultarRemuneracao`, que vale para PDF, PNG e texto ao mesmo tempo porque mora
  no dado); coluna é unidade errada (tirar «% do rateio» e deixar investimento por player deixa número sem explicação).
- Mockup **dentro do app** (`src/routes/tela-teste-bts-proposta.tsx`, gitignored), no worktree descartável
  `.claude/worktrees/bts-mockup` (ramo `bts-mockup-proposta`, nunca commitado), dev server próprio na porta **5176**
  (`m4-dev-bts-mockup` no `.claude/launch.json`), URL `http://localhost:5176/tela-teste-bts-proposta`, sem login.
  Componentes reais: a folha `BtsPropostaPrint` de verdade, renderizada no fluxo da página (`inline`) e obedecendo a
  `documento: { rateio, terreno, taxaERetorno, sistemaConstrutivo, obraPorPlayer, fotos }` — edições só no worktree.
- **Opção A** — as seis caixinhas moram na seção Exportar, sempre à vista, acima dos botões.
  **Opção B (recomendada)** — botões primeiro, como hoje; «Personalizar proposta (5 de 5 blocos)» recolhido, o mesmo
  idioma do «Ocultar personalização» do cartão do player. Motivo: no caso comum (tudo ligado) a seção não muda; a
  contagem no link denuncia quando algo está desligado; A empurra o botão de PDF para baixo de seis caixinhas.
  Uma terceira (filtro no diálogo de pré-visualização, sem gravar) foi descartada: quebra a fonte única.
- Medido no mockup (viewport 1100 × 1300): as caixinhas das duas opções são o mesmo estado; desligando «Rateio» e
  «Taxa e retorno» a folha perde a tabela, os cartões passam a «R$ 27/m² construído» sem yield/cap e as condições
  viram «Aluguel por m²» + «Prazo» — o modo discreto de hoje generalizado. «Fotos» aparece desligada quando a opção
  não tem foto. A tabela do rateio já sai sem a coluna do terreno (parte 1).
- 🔴 Armadilha confirmada de novo: Vite recusou servir a fonte Montserrat do `node_modules` do clone principal
  («outside of Vite serving allow list») — worktree precisa do próprio `bun install`, senão o mockup sai em fonte do
  sistema. E Tailwind v4 não gera classe para arquivo ignorado pelo git: o mockup usa só classes que
  `ferramentas.bts.tsx` já usa.

## Reversibilidade

- Parte 1: `git revert 218577c0`; nada gravado muda. Mockup: `git worktree remove .claude/worktrees/bts-mockup` e
  `git branch -D bts-mockup-proposta`; a entrada no `launch.json` (untracked) sai à mão. Portas, não alçapões.

## Erro do assistente

- Escrevi o nome do arquivo do registro anterior com 22h45 antes de olhar o relógio (era 22h41) — renomeado. Aqui o
  relógio foi lido antes.

## Pendências

- ⏳ Push, preview e PR da parte 1 (`bts-colunas-sem-informacao`).
- ⏳ Gustavo escolhe A ou B → implementação real: `documento` na `BtsEntrada` (normalize com padrão tudo ligado;
  `ocultarRemuneracao` migra para `taxaERetorno: false` na leitura), PDF/PNG/texto obedecendo, painel na seção Exportar.
- ⏳ Continua aberta: ocupação do terreno em 0 nos dois players com estacionamento em subsolo faz o rateio 0/0 e os
  R$ 4.000.000 somem da conta sem aviso — mesmo remédio do estacionamento (rateio pela construção ou igual), chave a
  escolher. E a decisão «igual» × terreno para o estacionamento.
