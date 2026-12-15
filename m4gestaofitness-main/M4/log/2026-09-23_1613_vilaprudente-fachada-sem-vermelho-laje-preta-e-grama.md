---
data: 2026-09-23 16:13 UTC
titulo: Vila Prudente — fachada sem vermelho, borda da laje preta e grama em volta
estado: NÃO no main — ramo vilaprudente-convidado-sem-rail, 2 commits à frente (f2a286ea)
resumo: Três ajustes na cena, pedidos pelos prints do Gustavo, cada um mostrado em prévia renderizada antes do commit.
area: infra
tipo: registro
---

- Faixas vermelhas em volta do vidro removidas: nos prints apareciam como linhas quebradas. mats.vermelho saiu do código.
- Borda das lajes dos andares em preto por fora, com as tampas ainda em laje (ExtrudeGeometry: grupo 0 = tampas, 1 = laterais). Some a faixa clara entre o térreo e a academia e o «dente» claro depois da farmácia.
- Decisão do Gustavo: a testeira branca da farmácia fica.
- Grama com textura de canvas sob o entorno (x -100..140, y 0..120, topo em -0,02, abaixo do piso do lote), no grupo «Rua e vizinhos».
- Prévias em ~/Downloads/vilaprudente-previa/ (tres, aerea, frontal, borda-*), feitas no app com Chrome headless. Andaime apagado; tela-teste = 0.
- Medido: tsc 0; vitest 105/1574; build ok; porteira 0.
- O PR a abrir leva f5cc6b05 (convidado sem rail) e f2a286ea.
- Reversibilidade: total, é só a cena; nada no banco.
