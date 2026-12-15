---
data: 2026-09-23 13:42 UTC
titulo: /projetos/vilaprudente — o modelo 3D do artifact entra no app, em ramo, sem publicar
estado: NÃO no main — ramo projetos-vilaprudente, 1 commit à frente (b49aa70c)
resumo: O artifact de Vila Prudente (versão F) virou rota do M4 com casco de Ferramentas e tokens da marca; commit b49aa70c no ramo projetos-vilaprudente.
area: infra
tipo: registro
---

- Pedido: levar o artifact claude.ai/artifact/UiLD4e4KV3EGNm7dwibEbp para dentro do M4 em /projetos/vilaprudente, com a identidade do M4.
- Erro do assistente: comecei a procurar o projeto pelo MCP do Lovable (a skill m4-prompt-e-conferencia ainda fala dele); o Gustavo cortou («lovable??»). O CLAUDE.md §0 já dizia: código é no clone. A skill está velha — pendência de corrigi-la.
- Feito em worktree .claude/worktrees/vilaprudente, ramo projetos-vilaprudente a partir de origin/main c604578c. Commit b49aa70c, 7 arquivos, sem push.
- Arquivos: src/lib/projetos/vilaprudente.ts (dados + travas puras de visibilidade), src/lib/projetos/__tests__/vilaprudente.test.ts (+7), src/components/projetos/vilaprudente/cena.ts (three.js), src/routes/projetos.vilaprudente.tsx, routeTree.gen.ts, package.json + bun.lock (three@0.160.0, @types/three).
- Identidade: casco da família Ferramentas (ToolHeader), Checkbox/Button/Sheet de ui/, rótulo de métrica padrão, números em font-mono tabular-nums, rótulo das cotas em Montserrat, borda --brand-red-bright, texto --brand-off, fundo --iron-0. O dourado #e0b04a do artifact saiu. Materiais do prédio mantidos (são o desenho da obra). prefers-reduced-motion desliga a inércia da câmera.
- Saídas da régua, declaradas: a cena tem céu azul próprio (é o desenho, não é o chão da página); o cabeçalho diz «M4 Ferramentas» porque o ToolHeader é fixo e não foi mexido.
- Medido: tsc 0 erro; vitest 104/1567 -> 105/1574; vite build ok; grep tela-teste no routeTree = 0; porteira 0 bloqueio.
- NÃO medido: a tela renderizada. A rota exige sessão e eu não faço login (§9). Falta abrir no preview da Vercel, em desktop e em iframe de 390 px.
- Não entrou: ficha no src/lib/tools/registry.ts (a rota não aparece na prateleira nem no hub). Decisão do Gustavo.
- Reversibilidade: total — apagar o ramo; nada no main, nada no banco.
