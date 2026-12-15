---
data: 2026-12-02 02:00 UTC
titulo: Care — 3D do MTS Desenvolvimento de Ombro (MTSSP) com os dois braços em repouso; vinha da Life Fitness com um erguido (altura 195 → 130 cm)
estado: NÃO no main — ramo care-mtssp-bracos, no preview (e3a4ce44); 0146 (só a nota) NÃO aplicada; aguarda «pode publicar»
resumo: braço erguido é do FBX original da LF (bbox idêntico 176×160×195); trocado pelo espelho do braço em repouso, só geometria do fabricante; Gustavo: «só essa está assim»
area: care
tipo: registro
---

- Gustavo (01/12, print do Pátio): «por que o braço está levantado no 3d?» → «só essa está assim».
- Causa: o FBX da Life Fitness (Simplified 3D/CET_MAC/MTSSP.FBX) já tem um braço no topo do movimento; bbox do FBX = bbox do GLB publicado (1,76 × 1,597 × 1,948 m). Não foi a conversão.
- Correção (scripts em scratchpad mtssp/: decod.mjs, troca2.py, cod.mjs, alfa.mjs): GLB publicado descomprimido → partes soltas → par espelhado (x→−x, tolerância 2 cm, mesmo nº de vértices e material); peças sem par acima de 0,95 m, a > 30 cm do centro e de material opaco sem textura = braços; o erguido sai, entra o espelho do braço em repouso; sobra acima de 1,32 m removida.
- ⚠️ Erros meus no caminho, pegos na conferência: (1) corte em 0,95 m levou o adesivo da capa (textura) — excluí material transparente/texturizado; (2) corte em 1,06 m deixou 574 faces do braço sem copiar — contagem de faces por material e lado pegou; (3) o Blender trocou alphaMode de 2 materiais — copiados do original pareando por cor/textura.
- Conferência: faces por material e lado (estrutura 2.594 × 2.619, capa 52 × 52, adesivos iguais); medidas 1,76 × 1,60 × 1,30 m; 12 materiais e 3 texturas webp iguais ao original; visualizador do preview mostra os dois braços em repouso.
- Antes/depois: ~/Downloads/M4-catalogo-matrix-completo-conferencia/mtssp_antes_depois.png.
- 0146: só a nota na ficha («3D ajustado pela M4…»). Reversível: GLB antigo no git; nota volta a null.
