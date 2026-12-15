---
data: 2026-10-02
titulo: Calculadora BTS ganha «+ adicionar terreno»; deploy bloqueado pela Vercel revela CVE no TanStack Start
estado: dois ramos com preview READY, sem merge — PRs a abrir pelo Gustavo
resumo: Vários terrenos por operação (origem por terreno, yield sobre o capital total). O deploy do ramo caiu em BLOCKED_PACKAGE (CVE-2026-102989, XSS); a produção está na versão vulnerável; correção em ramo próprio.
area: ferramentas
tipo: build
---

- Pedido: opção discreta de adicionar terreno na Calculadora BTS (2 terrenos a comprar, ou 1 do investidor + 1 a comprar).
- Decisão do Gustavo (02/10): no caso misto, o yield é sobre o CAPITAL TOTAL (terreno do investidor por valor de referência). Reversível: só a regra em `calcularBts`.
- Modelo: o 1º terreno continua nos campos de sempre; os outros em `terrenosExtras` (opcional). Projetos salvos não mudam. Novo `desembolso` (compra + obra) e `terrenoComprar` no resultado.
- Proposta (PDF, PNG, texto): helpers `faixasTerreno` e `linhasInvestimento` em btsExport.ts; terreno do investidor sai como «Imóvel próprio», sem valor; yield oculto quando há terreno do investidor (como antes). Teste garante que o valor de referência não aparece no texto.
- Ramo `bts-varios-terrenos` (c82f15d9 + merge 89afa45f). vitest: 1587 (era 1580 no ramo da correção; +7 em btsTerrenos.test.ts). Preview READY.
- 🔴 Deploy de c82f15d9 deu ERROR: `BLOCKED_PACKAGE` — @tanstack/react-start@1.167.50 vulnerável (GHSA-qx66-fv34-fjm8, XSS refletido sem autenticação em server functions). Produção (c39e56c0) está nessa versão.
- Ramo `tanstack-start-seguranca` (aae18c17): react-start ^1.168.60, react-router ^1.170.41, router-plugin ^1.168.42 (uma cópia só de router/router-core); `ErrorComponent` aceita `error: unknown`; routeTree regenerado. tsc limpo, vitest 1580, build ok, 3 páginas carregam no dev. Preview READY.
- Os logs de build pela API da Vercel deram 404 por id; o `get_deployment` pela URL trouxe o errorCode.
