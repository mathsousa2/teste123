---
data: 2026-10-18 04:37 UTC
titulo: Mercês — mezanino deixa de ser U e vira uma laje só de 560 m² no fundo (30,00 × 18,67); CA passa a 1,06 e entra outorga de ~R$ 65,5 mil
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: mezanino 460 em U → 560 m² cheio no fundo (30 × 18,67, borda em y 31,33, 8 pilares); computável 1.642 m², 88 m² acima do básico, outorga est. R$ 65.509; 2.014 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (18/10)** — «ao inves de fazer um mezanino em u, tire o buraco do meio e deixe ele no fundo da academia porem com 560m2».
- **Como ficou** (`src/lib/projetos/mercesSubsolo.ts`) — `AREA_MEZANINO_PEDIDA = 560`; `PROF_MEZANINO = 560 / 30 = 18,67`; `MEZANINO` é o retângulo x 0–30, y `FUNDOS − 18,67` (31,33) até 50. Fica atrás da linha do dente nas duas versões (Atual 25,60; Ampliado 19,00). Vão livre de 10 m na frente: 30,00 × 19,73 (Atual) e 30,00 × 18,41 (Ampliado).
- **Saíram** `LARGURA_MEZANINO`, `LARGURA_DIREITA`, `MEZANINO_LATERAL(_DIREITA)`, `MEZANINO_FUNDO` e `MEZANINO_EXTRA` (o U de 7,13 / 5,71 m). Entraram `PROF_MEZANINO` e `PILARES_MEZ`.
- **Pilares** — a laje vence 30 m: duas linhas de 4 (x 6, 12, 18, 24), uma 20 cm atrás da borda da frente e outra no meio da profundidade. Nas divisas e no fundo ela apoia nas paredes. ⚠️ É estudo, não cálculo estrutural. O pilar de x 18 não cai na chegada da escada (x 18,19–20,59; há um teste para isso).
- **Escada do mezanino** — continua a mesma (2,40, 28 espelhos, centrada). Encostava na borda do fundo do U e agora encosta na borda da frente da laje. O guarda-corpo corre a borda inteira (20 cm longe das divisas) e fica aberto onde a escada chega.
- ⭐ **Consequência medida** — computável 1.082 + 560 = **1.642 m²** contra 1.554 de terreno: **CA 1,06**, 88 m² acima do básico. Pela régua do projeto (`calcularOutorga`), **outorga onerosa est. R$ 65.509** (R$ 744,42/m²). Com 460 não havia outorga. O teste «CA abaixo do básico — sem outorga» virou «88 m² de outorga».
- **3D, croqui e tela** — laje, guarda, pilares e cotas na cena. A folha 4 do croqui foi redesenhada («no fundo, uma laje só»), e a folha 2 usa os mesmos pilares. A camada mostra «Mezanino — 560 m²». A descrição da rota fala em 560 no fundo. Conferido por foto do Chrome headless (gancho de câmera temporário, removido) e croqui nas duas versões.
- **Testes** — `mercesSubsolo.test.ts` reescrito para a laje no fundo (forma, 560 nas duas versões, pilares dentro dela, chegada da escada livre, outorga). Suíte: **133 arquivos, 2.014 testes**, todos passando; `tsc` limpo.
- **Reversível** — o U está no commit anterior (`b4a4856f`). Voltar é reverter este commit.
