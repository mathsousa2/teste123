---
data: 2026-10-15 15:26 UTC
titulo: Padrão de rua dos projetos 3D — 4 faixas de 3,30 m (2 por mão), linha dupla amarela, calçadas de 3 m — em src/lib/projetos/rua.ts, aplicado a Vila Prudente, Mercês, Jabaquara e Santana
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: a pista de 9 m com uma linha branca saiu de todas as cenas; o padrão mora num arquivo só (rua.ts, com teste); Jabaquara (Marapés e Guian), Vila Prudente e Mercês (todas as versões, que usam a mesma cena) e Santana (Moreira e Ramal); 131 / 1.984 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — «vamos fazer um teste, tire de todas as versões e projetos essa rua estreita e deixe essa nova que criamos como padrão de rua» (com print da Moreira de Barros no /projetos/santana-terreno).
- **Padrão** — `src/lib/projetos/rua.ts`: `FAIXA` 3,30 × `FAIXAS` 4 = pista de 13,20 m, calçada de 3 m de cada lado, linha dupla amarela no eixo (`COR_AMARELA`) e tracejado branco entre as faixas de cada mão; `RUA.fim` = −19,20 (antes −15). Teste: `rua.test.ts` (3 testes: medidas, faixas que se encostam, eixo e tracejados).
- **Aplicado** — Vila Prudente (`vilaprudente/cena.ts`, que serve as 9 rotas `/projetos/vilaprudente*`), Mercês (`merces/cena.ts`, `/projetos/merces` e `mercespharma`), Jabaquara (`jabaquara/cena.ts`, Marapés e Rua Guian, `/projetos/jabaquara` e `jabaquara2`) e Santana (Moreira e **Ramal dos Menezes**, que também ficou no padrão; `/projetos/santana` e `santana-terreno`). O chão e os vizinhos do outro lado da rua recuaram para depois de `RUA.fim`. O Petrópolis (`/projetos/shopping`) não desenha rua; ficou como estava.
- **Conferido em print** — vista aérea dos quatro e planta do Jabaquara.
- **Testes** — 131 arquivos / **1.984** (+1 arquivo, +3). `tsc` limpo, build ok.
- **Reversibilidade** — total; só desenho de cena.
