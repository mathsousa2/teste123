---
data: 2026-10-16 00:15 UTC
titulo: Mercês — o elevador vai para o canto da frente, encostado na rampa (x 22,80–25,00)
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: pedido sobre um print da planta do subsolo vista da rua (a rampa à esquerda); usa a sobra de 1,90 m entre a última vaga e a rampa mais a vaga de x 20,90; a vaga de x 11,50 volta; seguem 43 no subsolo e 53 no total; 132 / 2.003 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)**, com dois prints da planta do subsolo: «é elevador/escada? mova para esquerda de acordo com a foto e deixe no canto, o que acha?». O print olhava o lote da rua, com a rampa à esquerda. Na lib (x para a direita de quem olha da rua para dentro), «esquerda na foto» é o lado da rampa (x 25).
- **Resposta à pergunta** — é só o elevador, sem escada (a escada saiu na rodada anterior).
- **Mudança** — `ELEVADOR.x = RAMPA_X0 − 2,20 = 22,80`: caixa de 2,20 × 2,40 encostada na parede da frente e na da rampa, com o hall aberto para o corredor 1.
  - Ocupa a sobra de 1,90 m que havia entre a última vaga (até 23,10) e a rampa, e mais a vaga de x 20,90. A vaga de x 11,50 (onde o elevador estava) volta, e o total fica igual: 43 no subsolo, 53 com a frente.
  - Idoso: as duas vagas da fileira 1 mais perto do elevador (`IDOSO_F1`).
  - Na academia, a caixa sobe até +3,00 no canto da fachada com o dente, a uns 10 m da porta. A recepção pode ir para esse canto.
- **Conferido em print** (dev): planta e três quartos sem as fachadas.
- **Testes** — o do elevador agora confere o canto (encostado na rampa, à direita da porta). Total 132 / 2.003.
- **Reversibilidade** — total.
