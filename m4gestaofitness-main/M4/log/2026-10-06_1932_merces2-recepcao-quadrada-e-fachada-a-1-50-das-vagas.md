---
data: 2026-10-06 19:32 UTC
titulo: Mercês 2 — recepção quadrada (8,94 × 8,94) e fachada a 1,50 m das vagas da rua; 62 vagas (eram 64)
estado: NÃO no main — ramo projetos-merces (21a91fef), aguardando PR
resumo: Mercês 2 com fachada e recepção em y 6,50, recepção quadrada de 80 m², andar 6,50–38,17; estacionamento refeito em 3 corredores com vagas de 4,50 m — 62 vagas, TO 0,49, CA 1,03
area: projetos
tipo: registro
---

- **Pedido do Gustavo (06/10, sobre uma captura da frente do Mercês 2)**: «pode avançar a recepção e a academia até 1,5m depois das vagas e deixe a recepção com formato simétrico e não retangular».
- ⚠️ **Interpretação minha, a confirmar**: «simétrico e não retangular» lido como **quadrada** — 8,94 × 8,94 m (√80). Se ele quis outra forma (centrada na fachada, octogonal etc.), refazer.
- **Fachada da academia e frente da recepção em y 6,50** (vagas da rua y 0–5 + calçada de 1,50 m). Andar de 760 m² vai de 6,50 a 38,17 (24 × 31,67). Só no Mercês 2 — o Mercês com farmácia não mudou.
- **Estacionamento refeito**: com a recepção quadrada à frente, o arranjo antigo não fechava; três corredores de 5,00 m (y 11–16 só à direita da recepção, 25–30, 39–44) e vagas de 2,20 × 4,50 (medida da VP). **62 vagas** (10 rua + 5 + 5 + 9 + 10 + 10 + 13), contra 64 antes — perde 2. Atrás da recepção sobra um pátio (x 0–11,94, y 15,44–20,5, ~60 m²) sem corredor na frente; por ele passa a passagem de pedestre dos fundos — pode virar jardim (ajuda a permeabilidade).
- **Faixa da rua** até a porta da recepção, 18 cm fora do centro: 3 vagas à esquerda (de x 0,30) e 7 à direita.
- **Pilares** em x 3,0 · 14,3 · 24,7 nas linhas 6,55 · 10,70 · 16,00 · 20,35 · 24,70 · 30,00 · 34,35 · 37,87 — todas em fileiras, nenhuma em corredor (teste).
- **Código**: a cena do Mercês passou a aceitar `fundos`/`projecao` por versão; `geometriaDe`/`recepcaoDe` na lib.
- **Medido**: suíte 111 arquivos, 1.623 testes; `tsc` limpo; página conferida em captura (três quartos e planta).
- **Reversibilidade**: porta — commit no ramo; a versão anterior do Mercês 2 está em `705875d1`.
