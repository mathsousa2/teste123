---
data: 2026-09-30T00:23:00Z
titulo: Vila Prudente 3 — grade de pilares no ritmo das vagas, 67 → 69 vagas e sem balanço, em localhost
estado: APLICADO E CONFERIDO, falta publicar
---

- **Pedido do Gustavo**: «acho que dá pra melhorar a distribuição e talvez até aumentar as vagas», depois «monta um localhost».
- ⭐ **Diagnóstico pela planta da v2 (`farmacia-250`)**: os eixos x 14,3 / 24,7 deixam 5 + 4 + 1 vagas entre x 3,0 e 28,5, com ~1,3 m perdidos de cada lado da vaga isolada em x 25. Os vãos são de 11,3 e 10,4 m, e há 3,5 m de balanço até a borda da academia (x 28,50).
- **Versão nova `grade-9m`** em `src/lib/projetos/vilaprudente.ts`: eixos em x 3,0 / 12,1 / 21,2 / 28,1 (face esquerda), mantendo as linhas em y (5,05 · 12,45 · 20,05 · 24,55 · 29,85 · 34,2 · 38,55). Os pilares dos fundos (y 45,05) passam para x 13,05 / 21,85 / 28,45, na divisa entre duas vagas. As fileiras y 29,85 e 34,35 são refeitas com 4 + 4 + 3 vagas entre os eixos, e as motos de y 22,55 são refeitas com a mesma regra de +30 cm na boca.
- **Rota nova `/projetos/vilaprudente3`** com `versaoFixa="grade-9m"`, sem `soNome`, para o título mostrar a versão.
- **Medido por script sobre os elementos**:
  - `farmacia-250`: 67 vagas (62 livres, 5 travadas), 23 motos, 23 pilares.
  - `grade-9m`: **69 vagas (64 livres, 5 travadas), 23 motos, 31 pilares**.
  - Sobreposições pilar × vaga: só as intencionais dos fundos, 15 cm × 30 cm, 6 no total. Zero sobreposições vaga × vaga e vaga × acesso.
- **Vãos**: 9,1 / 9,1 / 6,9 m, sem balanço. A farmácia passa de 4 pilares internos para 2; os de x 12,1 ficam na divisa com a recepção.
- **Conferência**: `tsc` 0; vitest 105 / 1.580, todos verdes. Render headless em `localhost:5174/projetos/vilaprudente3` sem erro, com a fileira de pilares visível na borda direita. `routeTree.gen.ts` regenerado, com `tela-teste` = 0.
- **Ramo `vilaprudente3-grade`, commit `836daf0a`**, empilhado sobre `61b84fe3` (`projetos-sessao-local`). ⚠️ **Build encadeada**: a rota nova usa `ehConvidado`. **Não foi enviado ao GitHub.**
- **`.env`** do checkout principal ligado por symlink no worktree. Só tem URL e chave publicável, e é ignorado pelo git.
- ⚠️ **Pendências**: o pré-dimensionamento é de conversa (vigas ~90 cm para 9 m, pilares 40×40–50×50), tudo a validar com o calculista. Os pilares no desenho continuam com 30×30; engrossar pode tirar vaga. A vaga de 2,20 m de largura é a mesma da v2; não conferi a exigência da prefeitura. O pilar dos fundos em x 28,45 passa 25 cm da face da academia (28,50).
