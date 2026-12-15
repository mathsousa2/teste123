---
data: 2026-10-16 15:56 UTC
titulo: Mercês — mezanino com 10 m de largura (460 m², laterais de 18 m, começa 20,40 atrás da fachada) e escada no meio do vão subindo para o fundo
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Gustavo** — «o mezanino da Mercês está muito estreito, precisamos de muito mais largura, 5 m de largura é muito pouco» (o ampliado tinha 5,71; o atual 7,13). Perguntei a largura mantendo 460 m²; escolheu **10 m**.
- **Geometria** — `LARGURA_MEZANINO_PEDIDA` = 10 em `mercesSubsolo.ts`; comprimento das laterais pela área, 2·W·L + (30 − 2W)·W = 460 → **L = 18,00**; o mezanino começa em `Y_MEZ` = FUNDOS − 18 = **32,00** (nova, separada do `Y_DENTE`). Medido: atual a **20,40** da fachada, ampliado a **19,08**; área 460,00 nas duas; laterais 180 m² cada, fundo 100 m².
- **Escada** — o vazio do meio caiu para 10 m e a escada de lado a lado (11,18 m) não cabia. Agora corre em y, no meio do vão (x 13,80–16,20), de y 28,82 a 40,00, chegando na borda do fundo; mesmos degraus (28 × 17,9 cm, pisos 28, patamar 1,50), guarda-corpo dos dois lados. `ESCADA_MEZ` trocou `xTopo` por `yPat`/`yTopo`; cena e croqui refeitos para isso.
- **Cena** — guarda-corpo, pilares, cotas e rótulos do mezanino em `Y_MEZ`; a borda da frente da lateral direita para 20 cm antes da parede.
- **Croqui** — folha do mezanino, projeção e pilares no térreo, laje do mezanino no corte, tudo em `Y_MEZ`; rótulos reposicionados.
- **Conferido** — croqui (térreo e mezanino) e o 3D com câmera dentro da academia (provisória, devolvida).
- **Testes** — 132 / 2.008; teste do U agora pede W = 10 e laterais de 18; o da escada pede chegada na borda do fundo e centro em x 15.
- ⏳ **Main** — espera autorização (junto com o croqui).
