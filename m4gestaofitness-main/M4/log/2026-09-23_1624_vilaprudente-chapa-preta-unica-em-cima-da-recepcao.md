---
data: 2026-09-23 16:24 UTC
titulo: Vila Prudente — chapa preta única em cima da recepção
estado: NÃO no main — ramo vilaprudente-degrau-farmacia, 2 commits à frente (b418e7af)
resumo: A faixa preta sobre a recepção não era uniforme: eram três peças em profundidades diferentes. Virou uma chapa só, no plano da faixa da academia.
area: infra
tipo: registro
---

- Pelo print do Gustavo, em cima da recepção havia três peças: a faixa da recepção (y 4,97), a borda da laje (y 5,01, com serrilhado de sombra por causa das normais laterais do ExtrudeGeometry) e a faixa da academia (frente em y 4,80). Isso dava tons diferentes e uma fresta clara de 3 cm entre o topo das paredes (+3,97) e a laje (+4,00).
- Correção: uma chapa preta com frente em y 4,80, de +3,05 a +4,50, na largura da recepção. Vai em duas metades, térreo em G.lojas e laje em G.l1, para cada uma sumir com o seu grupo.
- O Gustavo aprovou o branco sobre a farmácia (3ba173db) na mesma mensagem.
- Prévias em 3x (chapa-tres-zoom, chapa-frontal-zoom em ~/Downloads/vilaprudente-previa/). Andaime apagado; tela-teste = 0.
- Medido: build ok; vitest 105/1574; porteira 0.
- Nota: a peça branca da farmácia fica 13 cm atrás do plano da faixa da academia. Se ele pedir, dá para alinhar ela também a y 4,80.
