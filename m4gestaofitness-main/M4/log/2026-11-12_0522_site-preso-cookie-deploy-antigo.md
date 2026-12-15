---
data: 2026-11-12 05:22 UTC
titulo: Site preso na tela de carregamento no Chrome do Gustavo (anônima abre) — um cookie prende os pedidos a deploy antigo: com cookies 404, sem cookies 200; SW passa a pedir /assets/ sem cookie
estado: NO AR (push no main a pedido, «pode publicar», 12/11)
resumo: medido no Chrome dele — HTML novo (x-vercel-id ok) cita index-ChEQERw4.js; fetch com credentials include → 404 HTML da Vercel (MISS), omit → 200; curl → 200 HIT; não é cache do SW (0 respostas ruins no m4-assets-v3); correção: sw.js pede /assets/ com credentials omit (fallback ao pedido normal), cache m4-assets-v4; suspeita: Skew Protection da Vercel (conector não enxerga o projeto) — pedido ao Gustavo conferir em Settings → Advanced
area: infra
tipo: registro
---

- **Sintoma:** depois das publicações, o Chrome dele fica no splash M4; aba anônima abre. Aconteceu em 11/11 e 12/11 (eu tinha atribuído a «versão anterior em cache» sem medir — erro meu).
- **Medição (Chrome dele, aba do meu grupo, mesmo perfil):** SW ativo, caches m4-html-v1/m4-assets-v3 sem nenhuma resposta ruim; o asset não estava no cache; pedido pela rede: `credentials: include` → 404 (corpo HTML de 404, x-vercel-cache MISS, server Vercel gru1); `credentials: omit` → 200. curl do Mac (sem cookie) → 200 HIT. Cookie não legível pelo JS (HttpOnly). Cookie `__vdpl` falso no curl não reproduz (id inexistente é ignorado).
- **Causa provável:** fixação de deploy por cookie (Skew Protection da Vercel). O conector da Vercel não lista o projeto (list_projects vazio, get_project 404) — não deu para confirmar a configuração; pedido ao Gustavo olhar Settings → Advanced → Skew Protection.
- **Correção publicada:** public/sw.js — /assets/ (públicos) com `credentials: "omit"`; se não vier ok, tenta o pedido normal; ASSET_CACHE v4.
- ⚠️ **Limite:** quem já está preso precisa limpar os dados do site uma vez (o próprio sw.js pode vir do deploy antigo). Desligar o Skew Protection resolve na origem.
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** um arquivo estático; revert simples.
