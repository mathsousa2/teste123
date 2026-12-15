---
data: 2026-12-02 00:55 UTC
titulo: Care — 158 produtos Matrix que faltavam (Matrix no Care passa de 115 para 273), 155 com 3D conferido por render
estado: NÃO no main — ramo catalogo-matrix-total (ca1f2a11); 0145 escrita, NÃO aplicada; aguarda «pode publicar»
resumo: todo o restante do catálogo Matrix (sitemap BR): 107 placas, 35 anilha, 8 peso livre, 8 cardio; foto oficial em todos, 3D ECDESIGN em 155; 0145 testada em begin/rollback
area: care
tipo: registro
---

- Pedido do Gustavo (01/12): «no m4 quero todo catalogo da matrix».
- Inventário: sitemap de br.matrixfitness.com/ptb → 277 páginas de produto; 115 Matrix já no Care (0139); faltavam 158.
  - 107 de placas: Aura G3 (27), Ultra G7 (22) e Ultra Base B/BH (22), Go (10), Versa (20) + Medical MD (3), Connexus FT/Hub/Crest (3).
  - 35 de anilha: Magnum PL + MG-405 (29), Xult/Varsity VY (6).
  - 8 de peso livre: Connexus Edge/Compact/Coluna/Armazenamento/Carrinho/Step+, Plataforma de alongamento, Trenó Xult.
  - 8 de cardio: Onyx (5), T3xm, R3xm, Virtual Training Cycle.
  - Fora: consoles de cardio (vão com a máquina) e o que só o site dos EUA vende.
- Fonte das fichas: API GraphQL do site (`/api/graphql`, getProductInfo por pdbId); EUA onde o BR não traz. Fotos: «PNG Hero»; 32 sem foto na API vieram da página renderizada. R3xm: trocada a foto do console pela «R3xm Frame». Onyx: só existe foto com fundo escuro (oficial, ficou).
- 3D: ECDESIGN (~/Downloads/ecdesign-matrix/comp), 155 de 158; sem 3D: G7-S79B, carrinho Connexus 3 prateleiras, trenó. Conferência por render em ~/Downloads/M4-catalogo-matrix-completo-conferencia (7 folhas): todos do aparelho certo. T3xm sem a malha ECDDesignOnly_01 (gltf-transform, script tira.mjs).
- Diferenças de medida 3D × site anotadas: adutoras/abdutoras e fly com braços/pernas abertos no 3D; VS-S331 3D 278 cm × site 180,5 (nota «conferir no local»).
- Migration 0145 (0144 está no ramo care-schwinn): id = md5('cat0112:'||chave); amostra de 7 linhas (todos os tipos/casts) rodada em `begin … rollback` no banco — passou, nada gravado (conferido).
- Publicar = merge no main + aplicar 0145 + conferir 158 linhas. Reversível: delete pelos ids md5 (grupos caem em cascata).
- Scripts e dados: ~/Downloads/M4-catalogo-matrix-completo-conferencia/_scripts.
