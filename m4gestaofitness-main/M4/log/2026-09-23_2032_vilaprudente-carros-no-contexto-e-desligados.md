---
data: 2026-09-23 20:32 UTC
titulo: Vila Prudente — Carros e motos passam para Contexto e abrem desligados
estado: NÃO no main — ramo vilaprudente-carros-contexto, 1 commit à frente (c7848c90)
resumo: «Carros e motos» saiu do Estacionamento para o Contexto e abre desligado; o Estacionamento ficou só com as vagas.
area: infra
tipo: registro
---

- Pedido do Gustavo: carros e motos em Contexto e não aparecem ao abrir o 3D.
- Medido no DOM renderizado local: vagas=true rua=true grama=true vizinhos=false carros=false; «Carros e motos» entre «Contexto» e «Cotas». Screenshot: ~/Downloads/vilaprudente-previa/carros-abertura.png.
- Os testes mudaram de um jeito que pode confundir: o teste de abertura foi reescrito para incluir os carros, e entrou 1 teste de grupos. Régua 105/1578 -> 105/1579. tsc 0; build ok; porteira 0.
