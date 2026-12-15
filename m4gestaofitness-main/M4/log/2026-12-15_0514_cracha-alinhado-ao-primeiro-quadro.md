---
data: 2026-12-15 05:14 UTC
titulo: Crachá alinhado ao quadro «Vínculo e cargo» (topo 157 = 157) e rótulo na borda do crachá — tamanho real Chrome 80 %, preview 910374cb
estado: NÃO no main — ramo cracha-novo; preview 910374cb
resumo: Ideia do Gustavo (Figma) aplicada: crachá desce 65 px até o 1º quadro quando cabe inteiro, senão fica no alto; coluna rola com o formulário; rótulo começa na borda do crachá; medido em 1488×779 a 80 %
area: equipe
tipo: registro
---

- Ideia: alinhar o crachá ao quadro «Vínculo e cargo» e, ao rolar, mostrar a nota de baixo. Ele desenhou no Figma («Prévia · Crachá alinhado a Vínculo e cargo»).
- **Erro do assistente:** o 1º mockup simulou 1190×623 sem zoom; o Chrome dele está em **80 %** (viewport CSS 1488×779, painel 1216×629). Na largura errada o título quebrou em 2 linhas e eu disse que o crachá «cortaria ~110 px» — falso. Descoberto pela barra lateral (256 CSS → 207 na captura). Mockup refeito em iframe 1488×779 com scale 0,8 (painel 973×503 na tela = captura 969×501). Memória: m4-tela-do-gustavo.
- Feito: `usePreviaAlinhada.ts` (margem do crachá = topo do formulário − topo natural, só se couber inteiro; rolagem da coluna acompanha o formulário; só ≥ 1101 px) + rótulo «Crachá digital · prévia» com 270 px, centrado = começa na borda do crachá.
- Medido no preview (iframe 1488×779 a 80 %): formulário 157, crachá 157→509, nota até 575, painel 629; rótulo 1097 = crachá 1097, termina 13 px antes do expandir. Tela baixa (painel 450): crachá fica no alto (92→444), sem margem. Pasta limpa: tsc 0, vitest 209/2.804.
- Preview avançado sobre 0f0f1a24 (hub, outra sessão) só com os 3 arquivos meus.
- Reversibilidade: total, só tela.
