---
data: 2026-12-14
titulo: Erro meu — envio ao preview tirou o trabalho de outra sessão (0303); seletor da frase corrigido
estado: corrigido no preview
resumo: commit-tree com a MINHA árvore sobre um preview que outra sessão tinha avançado desfaz o trabalho dela; juntar antes de enviar
area: cofre
tipo: erro do assistente
---
- 0b6ce718 (meu) foi feito com `commit-tree HEAD^{tree} -p origin/preview` quando o preview já estava em 091d2ab5 (outra sessão: contrato de trabalho no Acordo, migration 0303, 7 arquivos). A árvore do meu ramo não tinha esses arquivos → o preview ficou ~10 min sem eles.
- Corrigido: `git diff f1a97739 091d2ab5 | git apply -3` no ramo `moldura-modulos`, commit à parte, preview 6847503c. Diff vazio contra 091d2ab5 nos arquivos dela; tsc, build, 2789 testes.
- Lição: o `commit-tree` avança sem reescrever, mas o CONTEÚDO é o do meu ramo. Antes de enviar: `git log <último envio meu>..origin/preview` — se houver commit de outra sessão, juntar no ramo primeiro.
- Seletor da frase: nome visível com a largura dele + `<select>` transparente por cima; seta colada no nome (medido: rótulo 132 px = nome).
- Reversível: tudo em ramo/preview; main intocado. A migration 0303 não foi aplicada nem tocada por mim.
