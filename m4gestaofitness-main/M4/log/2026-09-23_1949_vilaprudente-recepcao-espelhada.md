---
data: 2026-09-23 19:49 UTC
titulo: Vila Prudente — recepção da academia espelhada, com vitrine também para o estacionamento
estado: NÃO no main — ramo vilaprudente-recepcao-espelhada, 1 commit à frente (d0cb71cc)
resumo: A parede escura dos fundos da recepção virou vitrine espelhando a frente (vidro, banda preta, caixilhos), virada para o estacionamento.
area: infra
tipo: registro
---

- Pedido pelos prints do Gustavo, vistos de trás: a recepção deve ser espelhada, virada para o estacionamento.
- loja() ganhou vitrineFundos. Só a recepção liga. Os fundos repetem a frente com as mesmas medidas, espelhadas em y1.
- Prévia: nenhuma vista pronta olha de trás. Pus uma câmera provisória por ?cam= no cena.ts, só para renderizar, e ela saiu antes do commit (grep ANDAIME = 0). Arquivos: ~/Downloads/vilaprudente-previa/recepcao-fundos*.png.
- Medido: tsc 0; build ok; vitest 105/1574; tela-teste = 0; porteira 0.
