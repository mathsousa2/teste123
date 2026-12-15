---
data: 2026-12-09 00:39 UTC
titulo: Rebranding interno NO AR em 5aafc7b2 — /contas /zelo /acordo com 301, mapa do Zelo e ícones opção A; pasta limpa 170/2499 + build
estado: NO AR em 5aafc7b2 (main), publicado a pedido do Gustavo («faz uma revisao geral e posta», 08/12)
resumo: ramo rebranding-interno (33 commits + merge do main 0176/0177) publicado; 301 medidos em produção; ícones creme sobre vivo nos 3 módulos
area: infra
tipo: registro
---

- Pedido: «faz uma revisao geral e posta» — tomado como a autorização de publicar.
- Revisão: merge de origin/main (GluteBuilder 0176/0177, só migrations já aplicadas + fotos em /care/fotos, que segue isenta do 301) sem conflito; nenhuma migration, pacote ou config no ramo; rotas renomeadas sem handler de servidor; avisos guardam IDs (nada no banco aponta para rota antiga); achado e corrigido: link de acesso da unidade (CareIdentityHeader) ainda em /care/solicitar-acesso → /zelo/solicitar-acesso.
- Pasta limpa (git archive + bun install --frozen-lockfile): tsc ok; vitest 170 arquivos / 2.499 testes (base do ramo = mesma régua); build ok; routeTree.gen.ts idêntico ao gerado; tela-teste 0; porteira 0.
- Preview (b1808787): 10 telas sem erro; /finance/lancamentos→/contas/lancamentos, /care/m/RDP002→/zelo/m/RDP002, /legal→/acordo/contratos.
- Produção (x-vercel-id gru1): 301 em /finance/lancamentos, /legal, /care/m/RDP002 (com e sem query); /care/fotos/glb-lep.webp 200; ícones rgb(71,124,62)/(14,129,157)/(40,120,192) com símbolo rgb(244,241,234).
- Medição enganosa evitada: um 200 em /care/m/RDP002?x=1 logo após a troca era do deploy anterior; remedido 3× = 301.
- Pendente (dele): Site URL do Supabase Auth ainda localhost:3000; apps instalados mantêm o ícone antigo até reinstalar; etiquetas físicas seguem com /care/m (301 cobre).
- Reversibilidade: revert do merge no main volta tudo (sem migration); os 301 têm cache de 1 h nos navegadores.
