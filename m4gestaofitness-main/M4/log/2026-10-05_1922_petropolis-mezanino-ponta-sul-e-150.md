---
data: 2026-10-05T19:22:51Z
titulo: Petrópolis — mezanino passa para a ponta sul (recomendação) com seletor de posição, e entra a opção de 150 m²
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: Resposta a «essa é a melhor posiçao para o mezanino?» e «faça também uma versao de 150m2»; ponta sul vira o padrão, fundo continua como opção.
area: projetos
tipo: desenho
---

- **Pedido:** «essa é a melhor posiçao para o mezanino? faça também uma versao de 150m2 de mezanino».
- ⭐ **Avaliação:** não era a melhor. No fundo, o mezanino comia parte da faixa grande (46,65 × 19,40 m), o melhor salão de pé-direito duplo, e ficava longe da entrada e da luz (só a fachada oeste tem vidro). **Recomendei a ponta sul**, a faixa estreita de 14,40 × 19,41 m: embaixo cabem vestiários e apoio, perto da recepção; a faixa grande fica inteira em pé-direito duplo para o treino; e o mezanino pega o vidro oeste. O que vai embaixo e a recepção são raciocínio meu, não pedido.
- **Medidas na ponta sul:** 150 m² = 14,40 × 10,42 m; 200 = 14,40 × 13,89; 250 = 14,40 × 17,36 (cabe nos 19,41). Laje do vidro até a parede do Carrefour, 3 pilares na frente (que dá para o norte), guarda-corpo de vidro, escada reta de 1,20 m encostada na parede do Carrefour (x 14,40), descendo para o norte (cerca de 7 m com o piso em +4,50).
- **Código:** `PosicaoMezanino` ("sul" | "fundo"), `POSICOES` e `POSICAO_INICIAL` = "sul" em `src/lib/projetos/petropolis.ts`; `mezanino(area, pos)` devolve também o lado da frente; `MEZANINOS` = [150, 200, 250]. A cena desenha as duas posições. A tela ganhou o seletor «Posição do mezanino». A seta do norte foi para (−26; 2), longe do rótulo do mezanino.
- **Medido:** `tsc` limpo; vitest de `src/lib/projetos` 21 → **22** (150/200/250 cabem na ponta sul; os testes do fundo passaram a cobrir 150). Prints da aérea e da planta sem cobertura no localhost:5182.
