---
data: 2026-10-14 16:15 UTC
titulo: O preview fixo voltou a ser o link entregue — e só ganhou o alias com um commit vazio só dele, mesmo empurrado primeiro
estado: preview.m4gestaofitness.com.br serve 38197664 (bts-retorno-projeto + commit vazio), conferido pelo Gustavo na tela; CLAUDE.md §5 corrigido no ramo bts-retorno-projeto, NÃO no main
resumo: entreguei o link vazio do vercel.app do ramo em vez de preview.m4gestaofitness.com.br; o mesmo commit empurrado para preview e para o ramo com 1 s de diferença deixou o domínio no build antigo; um commit vazio só do preview resolveu; regra no CLAUDE.md §5
area: infra
tipo: registro
---

- **⚠️ Erro meu** — entreguei `m4-repo-git-bts-retorno-projeto-…vercel.app` como link do preview. O Gustavo: «por que não estamos usando o domínio do preview?». O domínio fixo existe desde 10/09 (`2026-09-10_1600_…`), mas o `CLAUDE.md` §5 só listava o padrão por ramo, e eu não li o registro.
- **O ramo `preview` estava em `89a9a75a` (10/09)** — Legal trabalhista + um commit vazio. Conferido antes de reescrever: tudo, menos o commit vazio, está em `origin/worktree-legal-trabalhista`. ⚠️ Esse trabalho (CLT/Estágio) **não está no `main`**: `git grep -il trabalhista origin/main -- src` só acha o Finance.
- **Apontado com o ok do Gustavo**: `git push --force-with-lease=preview:89a9a75a … bts-retorno-projeto:preview` → `49141c5e`. **Reversível:** `89a9a75a` está anotado aqui.
- **🔴 O domínio não mudou.** Empurrei o mesmo `49141c5e` para `preview` e, um segundo depois, para `bts-retorno-projeto`. Causa provável (não medida — o conector da Vercel dá 403/404 para o projeto `m4-repo`): uma publicação só, ligada ao outro ramo. É a mesma forma do 404 de 10/09.
- **O que resolveu**: um commit vazio só do `preview`, `git commit-tree 49141c5e^{tree} -p 49141c5e` → `38197664`. ⚠️ O primeiro push recusou sem mensagem útil e o segundo, idêntico, passou.
- **Conferência**: o Gustavo viu a tela («foi»). Antes, um print com 1 player só fez parecer que não tinha subido, porque a barra só aparece com 2+ players.
- **Regra no `CLAUDE.md` §5** (commits `49141c5e` e `61340c60`, no ramo): o link entregue é `preview.m4gestaofitness.com.br`; o `preview` sempre recebe um commit vazio só dele; ele fala com o banco de produção.
- **Lição**: «empurre para o preview primeiro» foi a primeira versão da regra e falhou na primeira vez que foi usada. A versão que vale é «commit próprio».
