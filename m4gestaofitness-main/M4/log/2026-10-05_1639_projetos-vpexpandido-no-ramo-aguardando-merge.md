---
data: 2026-10-05T16:39:41Z
titulo: /projetos/vpexpandido criada no ramo — Vila Prudente com anexo 1.961 e farmácia de 200 m², aguardando o merge do Gustavo
estado: APLICADO E CONFERIDO, falta publicar
resumo: Rota nova src/routes/projetos.vpexpandido.tsx com versaoFixa anexo-farmacia-200; commit dd88b80c no ramo vilaprudente-1961-farmacia20.
area: projetos
tipo: build
---

- **Pedido:** «ok! inclua esse em m4 /projetos/ como /vpexpandido».
- **Feito:** `src/routes/projetos.vpexpandido.tsx`, que mostra só a versão `anexo-farmacia-200` (`versaoFixa`, `soNome`), com título «Vila Prudente expandido - 3D», og:/twitter: próprios e link público como as outras páginas. Commit **dd88b80c** no ramo `vilaprudente-1961-farmacia20`. O `routeTree.gen.ts` entra com zero `tela-teste`.
- **Conferido:** localhost:5181/projetos/vpexpandido responde 200 e a planta mostra 84 vagas, farmácia 14,47 × 13,85 m e recepção 76 m². `tsc` limpo; vitest de `src/lib/projetos` 16/16. O build de um commit anterior do ramo (`fe0a859e`) passou numa pasta limpa.
- ⏳ **Não está no ar.** Publicar é merge no `main`, e esse botão é do Gustavo (PR). O ramo está 13 commits à frente do `main` e 0 atrás, então o merge é fast-forward.
- ⚠️ **O merge leva junto o que ainda não estava no `main`:** `/projetos/vilaprudenteanexo` (com as versões terreno-1961, vp2-1961, anexo-farmacia-250 e anexo-farmacia-200), a cota lateral corrigida, o suporte a farmácia em L e a moto deitada na cena. O /projetos/vilaprudente2 continua com a simulação de 411 m².
- ⚠️ **Ainda abertos:** os textos fixos «Recuo da recepção 6,43» e «Lateral exposta 4,93» aparecem também nesta página; o preview da Vercel do ramo não atualizou nos envios anteriores (causa não medida).
