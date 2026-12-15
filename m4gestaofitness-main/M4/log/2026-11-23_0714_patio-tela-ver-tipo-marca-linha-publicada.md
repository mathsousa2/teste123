---
data: 2026-11-23
titulo: Tela Ver do Pátio com a mesma hierarquia do PDF — publicada («pode publicar também»)
estado: publicado (main 5d471f7f)
resumo: tipo em aba, marca uma vez, linhas recuadas na tela Ver/Editar; mockup feito com o componente real e os 81 itens da Mercês
area: ferramentas/patio
tipo: build
---

- **Pedido:** «a tela principal não organizou ainda?» — o PDF/PNG (cb0a0921) não mexia na tela. Mockup com dados reais (claude.ai/artifact/71oprK9j2bjuoz2Jmv9uxu) e «pode publicar também».
- **Mudança:** `PatioVer.tsx` — aba marinho por tipo com total; marca uma vez por tipo (logo `area 2400 / 150×34`), total omitido se o tipo tem uma marca só; linha em subtítulo cinza, unidades só se a marca tem mais de uma; cartões recuados com filete. `TotalGrupo` deu lugar a `Totais`/`unidadesTxt`. Cartões, Editar, busca e filtros iguais.
- **Método do mockup:** `.tmp-print/tela.test.tsx` (fora do git) → `renderToStaticMarkup(PatioVer)` + CSS de produção (`styles-*.css` **e** `index-*.css`, que tem o tema `m4-tema`; sem ele a tela sai escura).
- **Medido:** pasta limpa 143 / 2087; produção serviu o código novo na 3ª tentativa (~1 min), pelo conteúdo do chunk `useRecorteExport-*`. Também conferido: o PDF/PNG de cb0a0921 no ar (chunk `useRecorteExport-D3fxP-Ih.js`).
- **Lição:** minha 1ª conferência da produção do PDF «rodou 40 vezes» com caminho de arquivo errado e não provou nada; o `grep` do Mac é o ugrep e falhou em regex simples. Conferência refeita em Python.
- **Reversibilidade:** revert de 5d471f7f; sem banco.
