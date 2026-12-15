---
data: 2026-10-16 00:29 UTC
titulo: Preview «não atualiza» — causa: o service worker registrado em host protegido pela Vercel serve a cópia velha; correção no register-sw (não roda em preview.* nem *.vercel.app)
estado: CORRIGIDO no ramo projetos-santana e no preview; NÃO no main
resumo: em cada endereço de preview já aberto, o Gustavo via a versão daquela primeira visita; get_deployment provava que o alias servia o commit certo; o shouldRegister calculava o host e não usava; agora retorna false em preview.*, *.vercel.app e localhost; quem já tem o SW instalado precisa limpar os dados do site uma vez
area: plataforma
tipo: registro
---

- **Sintoma (15/10, 20:30–21:28)** — o Gustavo via no Chrome a versão anterior do Mercês em **todo** endereço de preview que já tinha aberto: `preview.m4gestaofitness.com.br` (também com `?sw=off`), o alias `m4-repo-git-preview-…vercel.app` e cada URL de deploy depois da primeira visita. O `get_deployment` da Vercel mostrava os aliases no commit certo, READY.
- ⭐ **Causa** — `public/sw.js` faz network-first na navegação, e no `catch` serve o HTML guardado. Atrás do login da Vercel (Deployment Protection), a busca feita de dentro do SW cai no redirecionamento para o login e falha; o SW entende como «offline» e devolve a cópia da primeira visita, que carrega os assets antigos.
- **E o defeito do código** — `src/lib/pwa/register-sw.ts` diz no topo «Nunca roda em preview/dev/iframe» e calcula `const host = window.location.hostname`, mas nunca o usava. O SW se registrava em todo host de produção do build, inclusive no preview.
- **Correção** — `shouldRegister()` retorna `false` em `preview.*`, `*.vercel.app` e `localhost` (aí o `registerServiceWorker` já chama `unregisterMatching()`). Produção (`m4gestaofitness.com.br`) não muda.
- ⚠️ **Quem já tem o SW velho instalado** continua preso, porque o HTML velho carrega o register-sw velho. É preciso uma limpeza manual por host (DevTools → Application → Storage → Clear site data) — passei o passo a passo ao Gustavo. Depois disso, o código novo não registra mais.
- ⚠️ **Erro meu registrado** — supus «build ainda rodando» duas vezes e mandei `?sw=off`, que não desliga um SW já ativo (ele intercepta a navegação antes do script rodar). Só achei a causa ao ver que o alias novo também ficou preso depois da primeira visita.
- **Testes** — 132 / 2.003, build ok.
