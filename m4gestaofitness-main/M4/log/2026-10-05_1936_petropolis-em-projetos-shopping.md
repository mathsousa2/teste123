---
data: 2026-10-05T19:36:54Z
titulo: Petrópolis passa a ser /projetos/shopping (a rota /projetos/petropolis sai antes de ir ao ar)
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: git mv de src/routes/projetos.petropolis.tsx para projetos.shopping.tsx; nada mais muda.
area: projetos
tipo: build
---

- **Pedido:** «coloque em m4 /projetos/ como: /shopping/».
- **Feito:** `src/routes/projetos.shopping.tsx` (renomeado de `projetos.petropolis.tsx`, que nunca foi publicada); título da prévia continua «Petrópolis - 3D»; componentes e dados continuam em `petropolis`. `routeTree.gen.ts` regenerado, com zero `tela-teste`.
- **Conferido:** localhost:5182/projetos/shopping responde 200 e abre a tela; `tsc` limpo; vitest 23/23.
- ⏳ **Publicar** é merge no `main` pelo PR do Gustavo; depois disso fica em https://m4gestaofitness.com.br/projetos/shopping.
