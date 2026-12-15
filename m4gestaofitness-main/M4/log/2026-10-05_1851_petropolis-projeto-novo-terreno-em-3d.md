---
data: 2026-10-05T18:51:39Z
titulo: Petrópolis começa — o terreno da academia no estacionamento do River Shopping em 3D (/projetos/petropolis), 1.633 m² em degraus
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: Página nova só com o terreno, tirado do DXF; programa anotado (1 pavimento ~1.630 m², pé-direito 8–10 m, mezanino 200–250 m²).
area: projetos
tipo: desenho
---

- **Pedido:** «preciso iniciar esse projeto novo chamado Petropolis», com ~/Downloads/Petropolis.dxf (20 MB, AC1018, salvo pelo cloudconvert).
- **O que é o DXF:** planta do estacionamento do **River Shopping**, entre a Av. do Centenário e a Av. Senador Darcí Ribeiro, em metros (o `$INSUNITS` diz 4 = mm, mas as vagas medem 2,5 de largura). Vem em duas cópias lado a lado: o existente (`_STE_EXISTENTE`) e o projeto de sinalização R2 (camadas SN, 1ª/2ª etapa, placas).
- **Duas áreas de academia no arquivo:** «Área da Academia 1630m²» (existente) e «Estudo de área 1.518 m²» (R2). O Gustavo escolheu a de **1.630 m²**.
- ⭐ **O contorno** está na camada `ARQUITETURA_Caneta_No__1`, em linhas soltas (não é polilinha fechada): 8 lados em degraus. Com a origem no canto de baixo à esquerda (x 1015,29; y 1917,04): faixa de cima 46,65 × 19,40, do meio 22,00 × 20,39, de baixo 14,40 × 19,41. **Área 1.633,09 m²** (bate com o rótulo de 1.630), **perímetro 211,70 m**. Os traços vermelhos da camada 0 junto do rótulo são um detalhe de muro com a seta do norte, não o lote.
- **Norte:** a seta do DXF aponta para (6,76; 5,01), a 36,5° do eixo x da planta, para cima e à direita.
- **Programa dito pelo Gustavo (ainda não desenhado):** «um pavimento de 1630 com pé direito duplo de 8 a 10m2 com 200 ou 250m2 de mezanino». Ele quer ver o terreno antes: «por enquanto temos apenas o terreno e preciso ver ele primeiro para depois pensar em como vai ser a academia nele».
- **Feito:** `src/lib/projetos/petropolis.ts` (lote, área, perímetro, norte, nomes, programa, camadas e vistas), `src/lib/projetos/petropolisEntorno.ts` (1.355 segmentos do entorno, gerado uma vez com ezdxf da camada `_STE_EXISTENTE` e da de arquitetura, sem sinalização, num raio de ~100 m), `src/components/projetos/petropolis/cena.ts` (three puro: grama, piso do estacionamento, linhas do entorno no chão, lote em destaque com borda, cotas dos 8 lados, área, nomes das vias e áreas, seta do norte; vistas três quartos, aérea e planta) e `PetropolisTela.tsx` (mesmo casco da Vila Prudente). A rota `/projetos/petropolis` é pública, como as outras, e o convidado vê sem rail. Teste novo com 3 casos (área, perímetro e 8 lados, entorno).
- **Medido:** `tsc` limpo; vitest de `src/lib/projetos` 16 → **19**; localhost:5182 com prints da planta e de três quartos.
- ⚠️ **Erro meu, visto no print e corrigido:** os rótulos saíram minúsculos na planta (tamanho em metros). Agora têm tamanho fixo na tela (`sizeAttenuation: false`). E o «N» cobria a ponta da seta, que parecia apontar ao contrário; afastei o rótulo e aumentei a seta.
- **Código:** ramo `projetos-petropolis`, a partir do `main` 6ae844bf, commit 6e890763, worktree `.claude/worktrees/petropolis`. ⏳ Publicação pelo PR do Gustavo.
- **Pendente:** o volume da academia (pavimento único, pé-direito duplo, mezanino de 200 a 250 m²) e a área de estudo de 1.518 m² do R2, se ele quiser comparar.
