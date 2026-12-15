---
data: 2026-09-23 20:35 UTC
titulo: Carros e motos no Contexto, desligados, no ar (PR #25)
estado: NO AR em e2c12761
resumo: origin/main e2c12761 contém c7848c90; em produção, sem sessão, a página abre com carros=false e «Carros e motos» dentro do Contexto.
area: infra
tipo: registro
---

- DOM renderizado de produção, sem sessão: as leituras 1 a 3 ainda eram do build antigo (carros=true, no Estacionamento); as 4 e 5 vieram iguais: vagas, rua e grama ligadas, vizinhos e carros desligados, «Carros e motos» no Contexto.
