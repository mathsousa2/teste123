---
data: 2026-09-28 18:57 UTC
titulo: Supply sozinho, o Care fica para depois — o protótipo em oito passos roda dentro do app (tsc 0, 172 de 172 classes em arquivo rastreado, nenhuma tela rola na horizontal) e ensinou o estado «a conferir» e a alçada pelo total da negociação
estado: PROTÓTIPO, NADA COMMITADO — `src/routes/tela-teste-supply.tsx` (ignorado pelo git) no worktree `.claude/worktrees/supply`, ramo `supply-desenho` = `origin/main` 2189c7ac; desenho atualizado em `M4/referencia/Supply_Compras_Desenho_2026-09-28.md`; nenhuma migration, banco só SELECT
resumo: decisão do Gustavo — primeiro o Supply, a integração com o Care em desenho próprio (o Care saiu do corpo do desenho para um §13 estacionado, e a D9 foi junto); protótipo da vida de um pedido em 8 passos (novo pedido, meus pedidos, fila por estado e por item, nova compra com três compras irmãs, aprovação, recebimento, retirada autorizada, painel) em localhost:5177/tela-teste-supply; medido: tsc 0, das 179 palavras candidatas as 172 que são classe existem em arquivo rastreado, 0 rolagem horizontal a 390 e 1280 px
area: supply
tipo: registro
---

- **Decisão do Gustavo (28/09):** *«primeiro vamos desenhar o Supply, depois desenhamos a integração dele com o módulo
  do Care».* O desenho foi refeito sem o Care no corpo: saíram o nó «peça pedida no Care», o degrau 4b da migração e a
  D9; tudo o que já se sabia foi para o §13 da referência («Estacionado»), para o desenho próprio.
  **Reversibilidade:** total — é ordem de trabalho, não de código.
- 🔴 **Erro meu, da rodada anterior:** pedido «desenhar o Supply › Compras», e eu desenhei o módulo **e** a migração do
  Care juntos, com a integração espalhada pelo fluxo, pelos degraus e pelas decisões. Integração com outro módulo é
  capítulo próprio — senão a decisão sobre o módulo espera a decisão sobre o vizinho.
- **O protótipo** (`tela-teste-supply`, a regra da `design-m4`: mockup é dentro do app, com os componentes de verdade):
  a vida de um pedido em oito passos, `?passo=1..8`; celular num iframe de 390 × 844, computador em largura real.
  Worktree próprio a partir do `main` atual (o clone está em `saldo-e-contrapartes` = 15ffe9ce, base de 14/09); entrada
  `m4-dev-supply` acrescentada ao `.claude/launch.json` do clone (porta 5177; as outras duas entradas intocadas).
  1. novo pedido (catálogo com os mais pedidos da unidade, item fora da lista com foto obrigatória, urgência com
     motivo) · 2. meus pedidos («Precisam de você» em âmbar no topo, linha do tempo) · 3. fila do comprador **por
     estado** (5 colunas) e **por item** (a demanda das três unidades lado a lado) · 4. nova compra — três pedidos, uma
     negociação, três compras irmãs por CNPJ, cotações, alçada, como paga · 5. aprovação (motivo, último preço pago,
     três cotações, recusar com motivo) · 6. recebimento (quantidade, avaria, «a nota veio junto?», veio errado) ·
     7. retirada autorizada («mostre no balcão M4-1046», limite, validade, ninguém paga no balcão) · 8. painel (gasto
     por unidade × categoria com a linha da DRE, «sem destino na DRE», o que precisa de gente).
- **Medido:** `bunx tsc --noEmit` no worktree = saída 0, zero linha; o script que casa cada palavra de classe contra
  `git ls-files src` (sem `tela-teste`) achou 179 candidatas e 7 sem ocorrência — `12%,` `35%,` `minmax(150px,`
  `minmax(170px,` e três nomes de tela, nenhuma classe; `scrollWidth > innerWidth` = falso em novo pedido e aprovação a
  390 px e em fila, nova compra e painel a 1280 px; «Recebido com diferença» quebrava em duas linhas a 390 px —
  consertado, 36 px de altura; o nome do fornecedor no cartão da aprovação era cortado pelo selo — consertado
  (`scrollWidth > clientWidth` = falso).
- ⭐ **O que desenhar ensinou (já na referência):**
  - estado novo do pedido, **`a_conferir`** — entregue e ainda não conferido; sem ele o «Chegou — confira» não tinha
    lugar e o pedido ficava «a caminho» com a caixa no chão;
  - **a alçada olha o total da negociação, nunca a compra irmã** — senão dividir por unidade escapa da aprovação
    (limpeza da semana: R$ 1.295,90 no total, R$ 353,70 e R$ 395,80 em ARI e TAI); a trava ganha o teste do contrário
    com a negociação dividida;
  - o `AppShell` só mostra abas no Finance (`hideTabs = !isFinanceModule`) — o Supply precisa de seis, e elas viram
    campo da ficha, não `if`;
  - `--primary` é o vermelho do Finance e o `Checkbox` de `ui/` pinta com ele — no Supply, botão cheio no acento do
    módulo (texto escuro sobre `#94a3b8`: 7,59:1) e caixa nativa com `accent-color`, como o Legal faz com `LEGAL_AZUL`.
- ⚠️ **Método — o que não era defeito:** na primeira carga de cada rota, o aviso «Está demorando mais que o normal» do
  splash apareceu por cima da tela — é o `useDemora` de 10 s com o Vite compilando sob demanda; recarregado, `aviso:
  false`. E com o painel do navegador escondido o screenshot falha («not compositing frames») — as duas últimas
  conferências foram por DOM, que responde igual.
- ⚠️ **Não commitar do worktree:** o `src/routeTree.gen.ts` está modificado lá (13 ocorrências de `tela-teste`, todas da
  rota nova) — o §0 do CLAUDE.md manda zero antes de commitar. O andaime em si é ignorado pelo git.
- ⏳ **Aberto:** D1–D8, D10–D13 (a D9 foi para o Care); abas Fornecedores e Catálogo ainda sem tela; D12 (o
  cinza-azulado é frio e se parece com neutro — decidir olhando); depois, o desenho da integração com o Care (§13).
  Não mexi no `M4/INDICE.md` (outra sessão tem alterações não commitadas nele).
