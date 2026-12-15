---
data: 2026-09-23 20:20 UTC
titulo: Rua, Grama e Vizinhos no ar (PR #24)
estado: NO AR em ae19df28
resumo: origin/main ae19df28 contém d738deed; em produção, sem sessão, a página abre com rua=true, grama=true e vizinhos=false.
area: infra
tipo: registro
---

- Medido pelo que a pessoa vê, e não pelo nome de chunk: DOM renderizado de produção, sem sessão, lendo o aria-checked das caixas. As leituras 1 e 2 ainda eram do build antigo (só «entorno=true»); as 3 e 4 vieram iguais: rua=true grama=true vizinhos=false, sem «entorno».
