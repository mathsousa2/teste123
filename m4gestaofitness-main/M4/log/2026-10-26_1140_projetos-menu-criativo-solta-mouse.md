# Projetos · Mercês — menu do botão direito no Criativo solta o mouse (26/10/2026)

**Pedido (Gustavo):** no Criativo, abrir o menu da máquina (botão direito) obrigava a apertar Esc para liberar o cursor; queria soltar sozinho e voltar como estava depois da ação.

**Feito (ramo `projetos-menu-solta-mouse`, ce301ec8; preview f9d0e2c6):**
- `cena.ts`: botão direito com mouse preso → `exitPointerLock()`, menu abre na mira (centro do canvas); `aoMenu` ganha `preso`; `layout.prender()` novo.
- `EditorLayout.tsx`: `fecharMenu()` — escolher uma opção ou clicar fora prende de novo se estava preso; Esc deixa solto (o Chrome não aceita prender pelo Esc).

**Conferência:** tsc/eslint limpos nas linhas mexidas; pointer lock não dá para automatizar — conferência no navegador é do Gustavo.
**Pendente:** autorização para publicar no main.
