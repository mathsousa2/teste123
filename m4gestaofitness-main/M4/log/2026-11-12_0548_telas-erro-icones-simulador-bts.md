---
data: 2026-11-12 05:48 UTC
titulo: Telas de aviso (404, erro, erro do servidor) na identidade M4 e em português; «Simulador de BTS»; ícones novos do Pátio e do BTS — e o cookie de deploy antigo que segue prendendo o Chrome do Gustavo
estado: NO AR (push no main a pedido, «pode publicar tudo», 12/11)
resumo: TelaAviso (marinho + símbolo + Sora + botão verde) no 404/erro do app e error-page do servidor; «Calculadora BTS» → «Simulador de BTS»; ícones public/icons/patio.svg (extensora sobre a planta) e bts.svg (calculadora com prédio no visor + régua); medido: no Chrome dele até o sw.js chega do deploy antigo (sem v4), então a correção do SW não o alcança — só apagar os dados do site; pedido conferir Skew Protection na Vercel
area: infra
tipo: registro
---

- **Telas de aviso:** NotFoundComponent e ErrorComponent do __root usam src/components/marca/TelaAviso.tsx; src/lib/error-page.ts reescrito no mesmo visual (HTML puro, símbolo inline). Textos: «Página não encontrada · O endereço pode ter mudado ou não existe mais.» / «Esta página não carregou · Algo deu errado do nosso lado. Tente de novo ou volte ao início.»
- **Nome:** registry, título/og da rota, ToolHeader, meta e texto de /ferramentas («Simuladores e montagens avulsas»).
- **Ícones:** mockup tela-teste-icones-ferramentas (gitignored) com ~25 opções; pedidos dele: mais opções, algo de máquina de musculação (cadeira extensora), tirar o «pé» verde, combinações D+E/N+E/F+E; escolhidos P (extensora v2 sobre grade, fundo marinho) e F+E (calculadora + régua, fundo creme). SVG extraído do próprio mockup.
- **Cookie de deploy antigo (continuação):** no Chrome dele, /hub dá 404 em hub-*.js etc. e `fetch('/sw.js')` volta SEM «m4-assets-v4» — o sw.js também vem do deploy fixado; a correção do SW publicada antes não o alcança. 🔴 Erro meu: disse que a correção «evita que se repita» sem medir que o próprio sw.js passaria pelo mesmo cookie. Saída: apagar os dados do site (ele decide; desloga) e conferir Skew Protection na Vercel (o conector não enxerga o projeto).
- **Erro meu (de novo):** prettier no __root.tsx reformatou o arquivo inteiro; revertido e só a troca reaplicada.
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só front/estáticos; revert simples.
