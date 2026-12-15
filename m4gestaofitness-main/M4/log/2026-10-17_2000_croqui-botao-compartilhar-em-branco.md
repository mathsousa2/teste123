---
data: 2026-10-17 20:00 UTC
titulo: Croqui — «Compartilhar PDF» aparecia em branco no iPhone (hover grudado depois do toque); corrigido
estado: NO AR, commit
area: projetos
tipo: registro
---

- **Gustavo (17/10, prints do iPhone)** — o menu de compartilhar abriu certo (Salvar em Arquivos, AirDrop, Mensagens…), mas o botão ficou um retângulo branco sem texto: «é normal o botão ficar assim quando acionado?».
- ⚠️ **Erro meu** — `.croqui-btn-on` (fundo branco, texto #111) perdia para `.croqui-btn:hover` (texto branco), que tem especificidade maior; no iPhone o :hover fica grudado depois do toque. O teste de toque emulado de antes só leu o texto do botão, não a cor.
- **Correção** — `.croqui-btn.croqui-btn-on, .croqui-btn.croqui-btn-on:hover` em `pecas.tsx`. Conferido por CDP com toque emulado e o mouse sobre o botão: `:hover` verdadeiro, texto rgb(17,17,17) em fundo branco.
- **Publicado** como correção da mudança autorizada às 16:5x («pode fazer isso e publicar»).
