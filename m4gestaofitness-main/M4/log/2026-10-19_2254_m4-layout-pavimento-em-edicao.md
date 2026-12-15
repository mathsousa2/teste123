---
data: 2026-10-19
titulo: M4 Layout — pavimento em edição, laje barra o clique, colar/laço no pavimento clicado
estado: preview
resumo: Clique atravessava a laje do mezanino; colar e laço caíam no térreo. Seletor Térreo|Mezanino|Ambos (padrão Térreo, com pilares e borda da laje). Ramo projetos-layout-pavimento (07d0e94b), no preview; não está no main.
area: projetos
tipo: correcao
---

- Pedido do Gustavo (19/10, Mercês): o clique no mezanino selecionava a máquina de baixo; colar uma esteira clicando no mezanino colocou no térreo; copiar/colar 2 máquinas não funcionava como no Care.
- Causas (lidas em `merces/subsolo/cena.ts`): `maquinaSob` testava só as máquinas (a laje não barrava); `colar` e o laço usavam `pisoAtivo()` = pavimento da seleção, «térreo» sem seleção. O copiar de várias já funcionava; o que falhava era a seleção e o colar no mezanino.
- Feito: seletor «Editando: Térreo | Mezanino | Ambos» (teclas 1/2/3), que abre no Térreo. No Térreo o mezanino some, ficam os pilares (`userData.pilar`), a borda da laje tracejada no chão e um vulto claro da laje. No Mezanino, as máquinas de baixo saem do clique. No Ambos, laje, paredes e pilares barram o clique (o vidro não). Colar e laço usam o pavimento do ponto clicado. Colocar ou mover para o outro pavimento leva a vista junto. «Baixar» volta para Ambos antes de exportar (o IFC usa `traverseVisible`).
- Medido: tsc limpo; vitest 136 arquivos / 2.048 testes. Teste de ponta a ponta no Chrome headless (vite local, câmera exposta só no teste e retirada antes do commit). Térreo, clique na esteira de baixo → selecionada. Ambos, mesmo ponto → nada (a laje barra). 2 no mezanino com Shift → copiar → desmarcar → colar no mezanino → 2 novas com `piso: mezanino`. Mezanino → a de baixo não é clicável. Laço no mezanino sem seleção → 2.
- Reversibilidade: total (um commit; o padrão «Térreo» é uma linha em `EditorLayout`).
- Pendente: aprovação dele no preview e depois PR/«pode publicar».
