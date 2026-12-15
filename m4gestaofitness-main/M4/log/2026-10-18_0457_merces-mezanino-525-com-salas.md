---
data: 2026-10-18 04:57 UTC
titulo: Mercês — mezanino de 525 m² (30,00 × 17,50) no fundo, com o programa de salas do Gustavo e corredor de 2,00; outorga est. R$ 40.314
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: mezanino 450 → 525 m² para caber o programa (cardio 173, fitness 140, vestiários 50+50, recovery 30, copa 10, escritório 6, DML 6, corredor 2,00); computável 1.607 m², 53 m² de outorga, R$ 40.314; 2.015 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (18/10)** — «olhe o glb… e veja se cabe tudo no mezanino… com corredor de acesso de 2m, faça a conta… e me fale antes de aplicar». Depois mandou a lista dele: cardio 160 (aberto), fitness 140 (8,00 × 17,50), vestiários 50 + 50 («corredor à parte»), recovery 30 (7,50 × 4,00), copa 10 (4,00 × 2,50), escritório 6 (3,00 × 2,00), DML 6 (3,00 × 2,00).
- **Medição do GLB** — o mezanino do GLB tinha 628 m². Programa dele: vestiários 54,5 + 54,5, fitness 148,3, recovery 33,7, copa 12,1, escritório 7,6, DML 7,6, 15 esteiras e 9 bikes (~123 m² com folga). Com corredor de 2,00 m, ~502 m²: não cabia em 450.
- **Conta da lista do Gustavo** — 452 m² de programa + 60 de corredor + 12 de chegada da escada = ~524 m², contra 450. Ofereci três opções (525 com outorga; 450 com cardio de ~86; 472, o máximo sem outorga). ⭐ **Ele escolheu a 1** («1»).
- **Disposição aplicada** (`SALAS_MEZ`, `CORREDOR_MEZ`, `AREA_CARDIO` em `mercesSubsolo.ts`; mezanino 30,00 × 17,50, borda da frente em y 32,50):
  - fundo, 8,00 m: fitness 17,50 × 8,00 (deitada; em pé não cabe, o mezanino tem 17,50 de fundo) + vestiário feminino 6,25 × 8,00 + masculino 6,25 × 8,00 = 30,00 exatos;
  - corredor de 2,00 de divisa a divisa (y 40–42), onde abrem todas as portas;
  - frente, 7,50 m, olhando o vão: cardio aberto **173 m²** (≥ 160 pedidos; a escada chega dentro dele); DML 2 × 3, escritório 2 × 3 e copa 4 × 2,50 à esquerda, encostados no corredor; recovery 4,00 × 7,50 à direita (os 7,50 × 4,00 dele, girado).
- **Pilares** — linha da frente (x 6, 12, 18, 24 em y 32,70) no cardio. A linha do meio caía no corredor e foi para a parede corredor/salas do fundo (x 6, 12, 17,50, 23,75 em y 42).
- ⚠️ **Erro meu** — na conversa estimei a outorga da opção 1 em «~R$ 39,5 mil» multiplicando 53 m² pelo valor unitário de 560 m². A régua do projeto (`calcularOutorga`) dá **R$ 40.314** para 53 m², porque o unitário muda com o excedente. O teste fixa 40.314.
- **3D** — piso por sala, paredes de 3,00 por dentro de cada sala (nas divisas e no fundo fecha a parede preta), porta de 1,00 para o corredor, esteiras na beira olhando o vão e uma fileira de bikes atrás (ilustrativas, fora da escada e dos pilares), rótulos na cota «Mezanino». **Croqui** — folha 4 com as salas, o corredor e o cardio; a tabela lista cada sala. Conferido por foto, Atual e Ampliado.
- **Testes** — novo teste das salas (áreas da lista, não se cruzam, cabem, encostam no corredor, cardio ≥ 160, escada chega no cardio); 525 nas duas versões; outorga 53 m² / R$ 40.314. Suíte: **133 arquivos, 2.015 testes**, todos passando.
- **Reversível** — 450 sem salas está em `8c43bd51`.
