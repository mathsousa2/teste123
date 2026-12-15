---
data: 2026-09-15 16:09 UTC
titulo: Mockup do portal do investidor depois da decisão A — PC inline e celular num iframe de 390 px, a mesma ordem e identidade de portal.tsx com dois números, o bloco de caixa e sem «Com/Sem financiamentos»
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado; andaime novo `src/routes/tela-teste-portal-investidor.tsx` (ignorado pelo git; tsc 0; classes auditadas contra arquivos rastreados); dados simulados; nada tocado em portal.tsx
resumo: `http://localhost:5173/tela-teste-portal-investidor` renderiza o portal do investidor duas vezes — PC na largura da janela e celular num `<iframe>` de 390 × 844 (o único jeito de medir media query, `tela.md`) — na mesma ordem de hoje (boas-vindas com chips · filtros · «Sua participação» · «Resultado da unidade» · indicadores · evolução · gráficos · detalhamento) com o decidido: «Seu resultado» (DRE) e «Seu distribuível» (% × min(lucro, caixa livre)), cartões da opção B, bloco novo «Caixa da unidade», evolução com a curva de caixa, pizza por natureza sem CAPEX, selo «parcial → definitivo» no lugar de «Mês em andamento», sem «Com/Sem financiamentos»; as cores cravadas viram token (âmbar = `--warning`, chips 9,88:1). Medido no iframe: 390 px, participação em 1 coluna, resultado em 2, sem overflow horizontal, 7 valores de KPI sem corte, 4.922 px de altura. Sem screenshot (o painel do navegador estava oculto) — medição pelo DOM
area: finance
tipo: registro
---

## O mockup — `tela-teste-portal-investidor` (andaime, ignorado pelo git)

- **Duas larguras de verdade:** PC inline; celular num `<iframe src="?view=solo">` de 390 × 844 — `?view=solo` renderiza só o portal. `resize_window` e estreitar o `body` não testam `sm:`; o iframe tem viewport próprio.
- **Ordem e identidade de hoje**, peça a peça (`portal.tsx`): boas-vindas com gradiente e chips (unidade · período · somente leitura · **selo de fechamento**) e «Exportar resumo» · barra de filtros (Último Mês · Período · Anual; **sem «Com/Sem financiamentos»**) · «Sua participação» (a seção verde) com **três cartões**: participação · **Seu resultado** (lucro de setembro, DRE, «antes da provisão de 13º/férias») · **Seu distribuível** (% × o menor entre o lucro e o caixa livre = caixa gerado − reserva; nunca negativo); linha «retido · 1 mês em revisão» quando há congelamento · «Resultado da unidade» (a seção âmbar) com os cartões da **opção B** (Faturamento · Despesa total · Resultado · Margem, fórmulas D3) · **«Caixa da unidade»** (bloco novo: Recebimentos · Pagamentos · Caixa gerado · Saldo) · Indicadores (8 cartões, iguais) · Evolução dos últimos 12 meses com **três curvas** (faturamento · resultado · caixa gerado) · Gráficos (pizza **por natureza, sem CAPEX** · faturamento por fonte · receita × despesa) · Detalhamento (os dois acordeões, por natureza; o de faturamento fecha em receita líquida) · rodapé «somente leitura · parcial até o 3º dia útil».
- **Saídas da régua, ditas:** os hex cravados de `portal.tsx` (`#eaa53a`, `#e0291b`, `#1f9d55`, `text-primary` nos chips a 2,76:1) viram token — âmbar em `color-mix(--warning)`, acordeões em `--destructive`/`--positive`, chips com fundo tênue e `text-foreground`. A Evolução aparece também no modo «mês» (hoje só em período/anual) — para o Gustavo ver a curva de caixa sem trocar o filtro; decisão dele se fica.
- **Medido no iframe (DOM, não screenshot — o painel estava oculto):** largura 390; «Sua participação» em 1 coluna e «Resultado» em 2; `scrollWidth ≤ clientWidth` (sem rolagem horizontal); 7 valores de KPI sem corte; gráfico a 316 px; altura total 4.922 px. PC: todas as seções e os 11 números esperados no DOM. `tsc` 0 no arquivo; 1 classe trocada (`sm:h-72` não existe em arquivo rastreado → `h-72`).

## As decisões que o mockup põe na frente do Gustavo

- O investidor **vê o parcial** (com o selo, como renderizado) ou só o definitivo do fim de M+1 (o cartão «Mês em andamento» de hoje)?
- Override por investidor só sobre «Seu resultado» — o distribuível é medido.
- A curva de caixa e o bloco «Caixa da unidade» ficam para o investidor, ou só o distribuível?
- «Resultado» dizer «antes da provisão de 13º/férias» até a provisão existir — ou apropriar a provisão já (a base existe).

⏳ Nada implementado. Nenhuma migration. Nenhum commit. `routeTree.gen.ts` com «tela-teste» — fora de qualquer commit.
