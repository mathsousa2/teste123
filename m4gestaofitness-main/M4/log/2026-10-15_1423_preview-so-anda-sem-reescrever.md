---
data: 2026-10-15 14:23 UTC
titulo: O domínio do preview só acompanha o ramo preview quando ele AVANÇA — reescrever com --force deixava o domínio no deploy anterior; resolvido sem o painel da Vercel
estado: preview.m4gestaofitness.com.br no deploy dpl_H9anNSw9… (commit 66949cc0, conteúdo de bad194aa); CLAUDE.md §5 corrigido no ramo projetos-santana, NÃO no main
resumo: corrige o registro das 13:55 UTC: não era «causa não identificada» — os envios com --force-with-lease não moviam o alias; um commit com o preview como pai (fast-forward) moveu na hora; medido pelo ID do deploy no erro do conector
area: infra
tipo: registro
---

- **Corrige** o registro `…_preview-fixo-preso-no-primeiro-deploy.md` de hoje, que dava a causa como não identificada e propunha «Assign Domain» manual. O Gustavo recusou fazer qualquer coisa manual («não vou fazer nada manual», «veja o que você mesmo está fazendo»), e foi isso que me fez olhar o meu próprio processo.
- ⭐ **Medição sem acesso ao painel** — o `web_fetch_vercel_url` do conector da Vercel dá 403 (o conector não tem o projeto `m4-repo`), mas o erro traz o endpoint com o **ID do deploy** que a URL serve. Assim se mede para onde o domínio aponta:
  - `preview.m4gestaofitness.com.br` e `m4-repo-git-preview-…` → o mesmo `dpl_HkYvM9Vd…` (o domínio segue o alias do ramo `preview`, que não andava);
  - `m4-repo-git-projetos-santana-…` → `dpl_8SQ8Bi2A…`.
- **Teste** — às 11:21 (−03) empurrei um commit com o mesmo conteúdo e **`-p origin/preview`**, sem `--force` (`66949cc0`, fast-forward de `ffc25354`). Depois do build, o domínio passou para **`dpl_H9anNSw9…`**. Os três envios anteriores eram `--force-with-lease` com commit vazio sobre o ramo (pai = o ramo, não o `preview`): Ready no painel e domínio parado.
- ⚠️ **Erro meu** — eu repetia a «regra do commit próprio» de 14/10 sem notar que o que importava era o pai do commit. Pedi ao Gustavo três rodadas de recarregar e reenviar, e duas ações manuais no painel, antes de olhar o que eu mesmo fazia. Em 14/10, o commit que «resolveu» (`38197664`, filho de `49141c5e`, que já estava no `preview`) também era um avanço sem reescrever.
- **Regra nova** no `CLAUDE.md` §5 (neste ramo): `C=$(git commit-tree <ramo>^{tree} -p origin/preview -m …)` e `git push origin "${C}:refs/heads/preview"`, sem `--force`.
- **Reversibilidade** — total; nada além de commits num ramo de preview.
