---
data: 2026-10-16 14:34 UTC
titulo: Mercês — mezanino volta a ser só a laje em U (460 m², largura igual nos três lados); saem vestiários, cardio, recovery, salas e galeria
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Pedido do Gustavo** — «tire todas essas areas vestiarios cardio etc, volte apenas a ser como era sem as areas, apenas a estrutura do predio, porem mantendo o mezanino de 460m2».
- **Geometria** — volta o U de antes de 16/10 (`LARGURA_MEZANINO` pela equação 2·W·L + (30 − 2W)·W = 460, fundo com a mesma largura W), começo das laterais no mesmo `Y_DENTE`. Medido: **atual W = 6,86** (era 6,49 com 440; 7,41 nas laterais na versão do cardio), **ampliado W = 5,55**; área 460,00 nas duas.
- **Removido** — `SALAS_MEZ`, `CADEIRAS_RECOVERY`, `CARDIO`, `GALERIA`, `PROF_CARDIO` em `src/lib/projetos/mercesSubsolo.ts`; o bloco das salas e os rótulos delas em `src/components/projetos/merces/subsolo/cena.ts`; as linhas da ficha. Isso desfaz também a galeria de 2,50 / recovery de 2,00 do registro 1426 (mesmo dia).
- **Mantida** — a escada de 2,40 do térreo ao mezanino (16/10), agora «encostada na borda do fundo do mezanino». ⚠️ Não perguntei; é o único acesso ao mezanino.
- **Testes** — 24/24 em `mercesSubsolo.test.ts` (testes de salas/recovery/ampliado vazio trocados por um só: só a laje, U uniforme, 460 nas duas versões); build ok.
- ⏳ **Main** — nada disso está em produção; depende do «pode publicar».
