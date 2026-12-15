---
data: 2026-10-18 05:25 UTC
titulo: Mercês — escada do mezanino passa a ser em U (opção 2): 4,90 × 6,04, patamar de virada de 2,40; as quatro opções desenhadas antes
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: escada do mezanino reta paralela à borda (11,18 × 2,40) → em U centrada na borda (dois lances de 2,40, patamar de 2,40 em +2,50, 4,90 × 6,04); opções em artefato privado; patamar das opções estava com 1,50 (erro meu)
area: projetos
tipo: registro
---

- **Pedido do Gustavo (18/10)** — «não sei se gostei dessa escada do jeito que ela está, quais seriam as outras opções?». Descrevi quatro opções e ele pediu o desenho («sim»). Planta das quatro ao lado da de hoje, na versão Atual: artefato privado https://claude.ai/artifact/Knd7eeN6vpssJqCvWBTLsW. Depois: «coloca a 2 no 3d pra eu ver como fica».
- **Aplicado** (`ESCADA_MEZ` em `mercesSubsolo.ts`) — em U, dois lances de 2,40 lado a lado (10 cm entre eles), centrados em x 15 e encostados na borda da frente.
  - O lance da esquerda sai debaixo da borda e sobe em direção à fachada; vira no patamar (+2,50); o lance da direita volta e chega na borda em x 15,05–17,45.
  - 28 espelhos de 17,9 cm, pisos de 28, 13 pisos por lance.
  - Ocupa 4,90 × 6,04. Campos novos: `vao`, `yBorda`; `y0` agora é a frente do patamar e `xTopo` é o lance de chegada.
- ⚠️ **Erro meu** — nas opções (texto e planta) pus o patamar do U com 1,50 e a escada com 4,90 × 5,14. Na virada de 180° o patamar tem de ter pelo menos a largura da escada (NBR 9077): ficou **2,40**, e a escada **4,90 × 6,04 (~30 m²)**, não 25 m².
- **3D** — degraus de madeira, vigas pretas inclinadas, dois pilares sob o patamar, guarda de vidro nos lados de fora, no meio e em volta do patamar; o guarda-corpo do mezanino abre só na chegada. **Croqui** — `EscadaMezanino` desenha o U (lances, patamar, seta do caminho); na folha 2 o rótulo «ACADEMIA» desceu para não cobrir a escada.
- **Testes** — escada em U nas duas versões (largura, patamar ≥ largura, encostada na borda, centrada, dentro do vão, fórmula de Blondel). Suíte: **133 arquivos, 2.015 testes**, todos passando.
- **Reversível** — a reta paralela está em `c8ece431`.
