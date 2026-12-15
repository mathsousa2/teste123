---
data: 2026-09-23 17:22 UTC
titulo: A prévia dos links dizia «M4 Finance» em 65 de 75 rotas — o __root.tsx passa a usar a ficha de cada módulo
estado: NÃO no main — ramo previa-padrao-m4, 1 commit à frente (75dfc63a)
resumo: Varri 75 rotas no HTML cru com o UA do WhatsApp: 65 tinham «M4 Finance» em algum campo de prévia. Agora fora de módulo sai «M4 Gestão Fitness», Care/Legal usam a própria ficha, e o /finance continua idêntico.
area: infra
tipo: registro
---

- Método: listei as rotas do routeTree.gen.ts (sem as internas, sem api e sem tela-teste, com param fictício nas dinâmicas) e baixei o HTML cru de cada uma com o UA do WhatsApp, extraindo og:title, twitter:title, title e og:description. Antes e depois; o depois em duas leituras iguais.
- Antes: 65 de 75 com «M4 Finance». O og:title era Finance em hub, auth, conta, perfil, configuracoes, reset-password, onboarding e aguardando-aprovacao. O twitter:title era Finance em quase tudo (home, Ferramentas, Legal inteiro). A descrição do Finance («DRE, dashboard…») aparecia no Care e no Legal.
- Correção (75dfc63a, só __root.tsx, só textos de prévia): /finance/* fica igual (o diff do antes e depois nessas rotas é vazio). Rota de módulo usa MODULES[x].name/desc via moduleForPath. Fora de módulo usa MAIL_M4.moduleName, «M4 Gestão Fitness». Ícones, manifest e tema intocados. Régua 105/1574.
- Não mexi, e é decisão do Gustavo: /onboarding e /aguardando-aprovacao ainda têm «— M4 Finance» no TÍTULO DA ABA, e a tela de onboarding tem o logo do Finance e «Seja bem-vindo(a) ao M4 Finance». São telas de entrada da plataforma inteira; trocar muda o que a tela diz.
- As rotas legadas da raiz (/analise, /lancamentos…) são redirects para /finance/* e ficaram de fora.
- Reversibilidade: total, é um arquivo.
