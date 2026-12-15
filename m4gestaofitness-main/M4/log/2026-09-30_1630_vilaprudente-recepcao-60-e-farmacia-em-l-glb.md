---
data: 2026-09-30
titulo: Vila Prudente — recepção 60 m² e farmácia em L (+20 m²), GLB entregue
estado: GLB entregue; versão no ramo local, sem push
resumo: A recepção da versão publicada (portal B, faixa no meio) cede 2,26 × 8,92 m do lado direito à farmácia; exportado GLB.
area: projetos
tipo: desenho
---

- Pedido: GLB de /projetos/vilaprudente com a recepção 20 m² menor, cedendo à farmácia pelo lado direito (planta ~/Downloads/Recepcao-Vila-Prudente.pdf: 6,71 × 8,92 = 59,85 m²).
- Versão nova `recepcao-60` (derivada de `portal-b-meio`): recepção x 3–9,71; elemento `farmacia-anexo` x 9,71–11,97, y 11,43–20,35 (recuado com a recepção, vitrine para o pátio). Farmácia 180 → 201 m².
- Porta da farmácia: centro da fachada (Gustavo, 30/09, perguntado conforme a regra do recuo de pedestre). Porta da recepção no centro dela (x 5,61), a calçada acompanha.
- Ramo `vilaprudente-recepcao60`, commit e5f3e10a, worktree `.claude/worktrees/vp-recepcao60`. Sem rota pública e sem push — reversível (apagar o ramo).
- GLB: ~/Downloads/VilaPrudente_recepcao60_farmacia+20.glb (790 KB), exportado por GLTFExporter numa rota andaime `tela-teste-vpglb` (gitignored) com Chrome headless; camadas do VIS_INICIAL (sem cotas, sem carros).
- tsc limpo; vitest de src/lib/projetos 13/13.
