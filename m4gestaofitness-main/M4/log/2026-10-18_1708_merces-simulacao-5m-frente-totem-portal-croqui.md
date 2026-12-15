---
data: 2026-10-18
titulo: Mercês — simulação 5 m à frente (Atual e Ampliado), totem/portal estilo Vila Prudente e croqui revisto
estado: PREVIEW (ramo projetos-merces-frente 55d464fe; preview b6e50638) — NÃO no main
resumo: duas versões novas no seletor (fachada 6,60 / 7,92, sem pátio, vagas direto da rua; 58 / 69 vagas; permeável 204 / 179 m²); totem, portal B com «altura máx. 2,50 m» e placa no hall nas simulações; croqui com 7 folhas, corte transversal, fachada e diagramação corrigida
area: projetos
tipo: registro
---

- **Pedido (18/10):** (1) simulação com a construção 5 m mais para a frente (ele leu 11,50 de recuo; medido: 11,60 = pátio 5,10 + vaga 5,00 + calçada 1,50), avisando antes o que muda; (2) analisar o croqui e trazer melhorias; (3) totem/portal no estilo Vila Prudente junto com a simulação. Aprovou a proposta com «confirmado» (inclusive o Ampliado opção (a)).
- **Decisão: o prédio ANDA, não cresce.** Crescer 150 m² para a frente estoura a TO (1.232 / 1.554 = 0,79 > 0,70). Reversível: só código.
- **Versões novas** (`VersaoEstacionamento`: `atual-frente`, `ampliado-frente`; as publicadas não mudam — medido: 58 e 69 + 11):
  - Atual · 5 m: fachada 6,60, fundos 45,00, rampa anda junto, 58 vagas (10 + 48), permeável 204 m² (13,1%), afloramento 5,01.
  - Ampliado · 5 m: fachada 7,92; a rampa não anda (patamar de 5 m), o dente encurta e os fundos param em 45,83 para manter 1.082 m²; subsolo acaba com o prédio → sai a fileira de 11 travadas (69 + 0); núcleo recua para a fileira 2 (escada em y 9,80, hall direto no corredor 1), recepção 35 m²; permeável 179 m² (11,5%); afloramento 5,10.
  - Frente sem pátio: 10 vagas de 5,00 encostadas no alinhamento, entrando direto da rua; calçada 1,60 / 2,92. ⚠️ guia rebaixada em 27 dos 30 m — a confirmar com Prefeitura/CET.
- **Totem/portal/sinalização** (só nas simulações): totem 7,00 × 0,40 × 1,60 na quina esquerda (x 0,05–0,45), academia em cima e «P / ESTACIONAMENTO / subsolo» embaixo; portal B (poste na divisa direita, 5,30, livre 3,40) com placa «↑ ACADEMIA →» e «ALTURA MÁX. 2,50 m»; placa suspensa no hall do subsolo; setas no piso.
- **Croqui** (`MercesCroqui.tsx` + `pecas.tsx`): «FOLHA n DE 7», versão no carimbo, escala gráfica (norte não medido: fora), um quadro só na implantação, notas curtas nos quadros do subsolo e do mezanino (antes cortavam), rótulos reposicionados (recepção, entrada, sofá, hall, passagem 4,60, cotas do fundo), contorno claro atrás de textos e cotas (`halo`, opcional em `Texto`; ligado em `Cota` — conferido no croqui da Santana), corte B transversal no mesmo SVG do A (o PDF pega um SVG por folha), Folha 6 com quadro próprio, Folha 7 fachada (totem rebatido).
- **Conferido:** tsc limpo; suíte 133 arquivos / 2.018 testes (era 2.017, +1 teste da simulação); 0 `tela-teste`; vite local + Chrome headless: 7 folhas × 4 versões sem quadro cortado a 1600 e 1280 px; 3D frontal com totem e portal legíveis.
- **Pendente:** aprovação dele no preview; publicar só com «pode publicar». Ramo de trabalho ainda não enviado ao GitHub (vai uma vez, no fim).
