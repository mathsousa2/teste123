---
data: 2026-10-18 04:25 UTC
titulo: Mercês — recepção e núcleo (escada e elevador do subsolo) trazidos do modelo «Merces-ajustes-v6.glb»; no preview, falta publicar
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: núcleo do GLB v6 (elevador 2,20 × 2,40 em x 18,75 + escada em U aberta 2,50 × 4,28, a 1,38 da fachada) e recepção de 41 m²; Atual 52 → 50 vagas, Ampliado igual; 2.014 testes passando
area: projetos
tipo: registro
---

- **Pedido do Gustavo (18/10)** — «/Users/gustavomedeiros/Downloads/Merces-ajustes-v6.glb use a parte da recepçao/suboloso e poscionamento da escada e elevador do subsolo para o terreo no m4 projetos merces».
- **O que o GLB é (medido)** — 2.011 nós; 467 `Mesh_*` são o export do próprio M4 (extras `origem: Mercês (1).glb`) e por cima vieram peças «MC», «V13», «V29» e «Porta merces_frente» (a recepção e o núcleo) e «MC6» (mezanino de 628 m² com salas, que **não** foi usado: o Gustavo tirou as salas em 16/10). Fachada do GLB em y 12,92 e laje do mezanino a partir de y 19,00 ⇒ ⭐ **foi desenhado sobre a versão Ampliado**; nela a escada começa exatamente na linha da fileira 3 (y 14,30).
- **O que entrou** (`src/lib/projetos/mercesSubsolo.ts`, medidas do GLB contadas a partir da fachada, iguais nas duas versões):
  - **elevador** 2,20 × 2,40 em x 18,75–20,95, porta para a frente nos dois pisos (+3,06 da fachada), poço até +3,08; no térreo abre na recepção, antes das catracas;
  - **escada em U aberta** (guarda-corpo de vidro, sem caixa), 2,50 × 4,28 em x 20,95–23,45, a 1,38 da fachada: lance A sobe do subsolo para o fundo (7 espelhos), patamar de 1,20 em −1,96, lance B volta para a frente (11 espelhos) e chega na recepção; 18 espelhos de 0,178;
  - **recepção** (`RECEPCAO`, `AREA_RECEPCAO` = 41 m² medidos): vidros de 1,10 em x 10,10 e 23,45, balcão de 3,26 (frente a +3,08) com armário de apoio, 3 catracas (passagem comum 0,65 e larga 1,05, PNE), vidro das catracas até o elevador (+4,28), sofá de espera junto da fachada;
  - **hall do subsolo**: na frente do elevador e da escada, ligado ao corredor por uma passagem de 1,55 entre a escada e a parede da rampa (x 23,45–25,00), como no GLB.
- **Saiu** — a escada de emergência fechada de 2,50 × 4,50 com porta para a calçada e o núcleo antigo (escada x 18,40, elevador encostado na rampa). Brand do balcão («Gaviões academia» em letreiro) não foi copiado — a cena da Mercês não tem marca.
- ⚠️ **Consequência no Atual (decisão minha, a confirmar com ele)** — com a escada a 1,38 da fachada, o núcleo passa 1,16 m da fileira 1 e entra no corredor 1 (fica com 3,84 m ali): as **2 vagas da fileira 2** de frente para ele saíram (sem manobra). Atual: **52 → 50 vagas (42 → 40 no subsolo)**. Ampliado continua 62 + 10 travadas. O pilar (20,60; 15,80) do Atual caía dentro do poço do elevador e saiu (o poço de concreto faz o papel dele). Reversível: se ele preferir, dá para ancorar o núcleo do Atual na fileira 1, mas aí a escada chega encostada no vidro da fachada.
- ⚠️ **Escada aberta, sem caixa enclausurada** (como no GLB): a rota de fuga do subsolo fica a confirmar com os Bombeiros — anotado na ficha («Escada»).
- **3D** (`cena.ts`): poço grafite com porta de aço nos dois pisos, degraus, patamar, longarinas e guardas de vidro da escada, vão na laje do térreo (furo no `prism`), vidros em volta do vão e da recepção, balcão grafite com frisos vermelhos, catracas, cadeiras, monitores, sofá; piso claro no hall do subsolo. Conferido no Chrome headless (CDP, câmera posta por um gancho temporário já removido), Atual e Ampliado, térreo e subsolo.
- **Croqui** (`MercesCroqui.tsx`): componente `Nucleo` desenha escada (lances, patamar, seta no sentido de quem anda), elevador e, no térreo, a recepção; no subsolo, o hall. A folha 3 deixou de listar «Entrada e saída», «Fluxo no pico», «Capacidade» e «Percursos» — a tabela já não cabia (cortava Afloramento, Escada e Elevador antes desta mudança); esses números continuam no 3D.
- **Testes** — `mercesSubsolo.test.ts`: o teste do elevador virou o do modelo v6 (posições, colados, 18 espelhos, dentro da recepção, ancorado na fileira 3 no Ampliado); vagas do Atual 52/42 → 50/40; novo teste «o hall chega num corredor, nas duas versões». Suíte: **133 arquivos, 2.014 testes**, todos passando; `tsc` limpo.
- **Não publicado** — vai para o preview (ramo `projetos-santana` → `preview`); main só com «pode publicar».
