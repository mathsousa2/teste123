---
data: 2026-10-05T19:32:45Z
titulo: Petrópolis — mezanino fora por enquanto, atrás de uma chave (COM_MEZANINO = false)
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: «pode excluir o mezanino por enquanto»; a academia fica só com o térreo de 1.633 m² e o pé-direito de 8/9/10 m.
area: projetos
tipo: decisão
---

- **Pedido:** «pode excluir o mezanino por enquanto».
- **Feito:** `COM_MEZANINO = false` em `src/lib/projetos/petropolis.ts`. Saem a laje, os pilares, a escada e o guarda-corpo da cena; os seletores de área e posição; a camada «Mezanino e escada»; as linhas «Mezanino» e «Área construída» dos números; e o grupo «Mezanino» da caixa de medidas. O seletor vira «Pé-direito» (sem «duplo») e o selo do cabeçalho deixa de dizer «com mezanino».
- **Reversível:** o código das duas posições (ponta sul e fundo) e das três áreas (150/200/250) continua; com `COM_MEZANINO = true` tudo volta como estava em 2daea352.
- **Medido:** `tsc` limpo; vitest de `src/lib/projetos` 22 → **23** (caso novo: a tela não fala de mezanino); print da aérea sem cobertura no localhost:5182.
- ⚠️ O prettier reformatou trechos de `petropolis.ts` e `PetropolisTela.tsx` além dos que mudei (só formatação).
