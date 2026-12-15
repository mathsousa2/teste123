---
data: 2026-10-16 04:22 UTC
titulo: Preview ainda travando — o sw.js agora se desinstala sozinho em preview.* e *.vercel.app (apaga caches, desregistra, recarrega as abas)
estado: NO PREVIEW (ramo projetos-santana); NÃO no main
resumo: o Gustavo teve de limpar os dados do site de novo em 16/10 (01:2x, −03); causa provável: a primeira limpeza (15/10, ~21:31) carregou o build anterior à correção, que registrou o SW de novo; agora o próprio sw.js, nesses hosts, se remove na próxima navegação — teste em preview.localhost (0 registros) contra localhost (1)
area: plataforma
tipo: registro
---

- **Gustavo (16/10)**: «tive que fazer cmd option i e clear, por que tô tendo que fazer isso direto?».
- **Conferido** — a Vercel servia o build certo (`dpl_BZeV…`, commit «mezanino de 460 m²»), e o Chrome dele mostrava o anterior.
- ⚠️ **Causa provável (erro meu de sequência)** — a correção do `register-sw` (não registrar no preview) entrou no preview em 15/10, por volta das 21:29. O Gustavo limpou os dados do site às ~21:31, possivelmente antes de o build ficar pronto. O build antigo carregou e registrou o SW de novo, que voltou a servir HTML velho. A correção só deixava de registrar; não removia um SW que já estivesse lá.
- **Correção** — `public/sw.js`: com `SEM_SW` (host `preview.*` ou `*.vercel.app`), o install faz `skipWaiting` e o activate apaga todos os caches, chama `registration.unregister()` e manda as abas abertas recarregarem (`client.navigate`). O `fetch` não intercepta nada. O navegador busca o `sw.js` de novo a cada navegação, então um SW antigo se troca por este e some sozinho. Produção não muda.
- **Teste** (Chrome headless, `public/` servido localmente): em `preview.localhost`, registrar o `/sw.js` termina com **0** registros (ele se removeu e recarregou a página); em `localhost`, **1** registro (como em produção).
- **Testes** — 132 / 2.008, build ok.
