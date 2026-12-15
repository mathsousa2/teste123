---
data: 2026-10-07 20:42 UTC
titulo: CLAUDE.md e cofre.md corrigidos — o worktree TEM M4/log/ (214 no main), worktree empresta pacote do clone principal, e a suíte é 117 / 1.738 em b8a1d68b
estado: NÃO no main — ramo docs-assessor-e-cheerio, sem push
resumo: §0 e cofre.md diziam que worktree não tem M4/log/ (está versionado desde 09/09; 214 no main); §1 ganha a armadilha do pacote emprestado (cheerio, PR #46) e a suíte 117 / 1.738 (árvore do main = 247e88d8, medida na pasta limpa); §5 lista as 8 variáveis do assessor
area: metodo
tipo: registro
---

- **Contexto**: depois do PR #46 (o `cheerio` declarado), o `main` foi para `b8a1d68b`. A árvore dele é **`247e88d8`, idêntica** à que eu tinha medido antes do merge (`git merge-tree` de `origin/main` com o ramo do `cheerio`). Valem para `b8a1d68b`, sem remedir:
  - `bun install --frozen-lockfile` passa;
  - **117 de 117 arquivos, 1.738 testes = 1.709 + 29**;
  - `tsc` 0, build ok, cron no `config.json`, nenhum `package-lock.json`.
- **Correção 1 (§0 do CLAUDE.md e `cofre.md`)**: as duas diziam que «worktree não tem `M4/log/`» e mandavam escrever no clone principal.
  - **Medido**: o `M4/log/` é versionado (primeiro registro no git em 09/09, `56799dfb` e `343ab78c`), e são **214** no `main` em 07/10.
  - O worktree tem a pasta como qualquer clone. Uma sessão isolada no worktree nem consegue editar o clone principal.
  - Os registros que aparecem como `??` no clone principal (que está no ramo antigo `saldo-e-contrapartes`) existem no `main`: dois conferidos.
  - Nova regra: o registro vai no próprio ramo, em commit à parte, e entra pelo PR.
  - A perda da MEMÓRIA em worktree, medida em 10/09, continua verdadeira e ficou.
- **Correção 2 (§1)**: a suíte passa de «104 / 1.567 (16/09)» para **117 / 1.738 em `b8a1d68b`**. E entra uma regra nova, com o porquê: **worktree empresta pacote do clone principal.** O Node sobe de `.claude/worktrees/<x>/` até o `node_modules` do clone.
  - O `cheerio` saiu do `bun.lock` no `aae18c17` (02/10, atualização de segurança do TanStack). **Conferido**: o diff do `bun.lock` desse commit tira 7 linhas com `cheerio`, e ele é ancestral da base `1d4b4350`.
  - Desde então, 3 arquivos passavam no worktree e não carregavam na pasta limpa.
  - O registro do Mercês (06/10) e o meu primeiro do assessor contaram com o pacote emprestado no worktree. O meu já trazia os dois números (worktree e pasta limpa) e dizia por que diferiam.
- **Correção 3 (§5)**: as 8 variáveis que o assessor pede (2 de config, 6 segredos), com a nota de que, sem elas, as rotas recusam tudo e a tela mostra quais faltam. As 9 de antes ficaram como estavam: o assessor ainda não está configurado.
- **O «1 of 2 checks passed» do PR #46** (a captura do Gustavo, 17:40, logo depois do merge), lido pelo Chrome uns 4 min depois:
  - A **página de cada commit** diz **success**: `b8a1d68b` com 1 de 1 (a publicação em produção) e `d7094c5e` com 2 de 2.
  - Na **página do PR**, a linha do merge continuava dizendo «1 of 2», e o comentário do bot da Vercel, «Building». A linha parece ser o retrato do instante do merge.
  - Fica valendo o status do commit, junto com a produção: as quatro sondas do assessor deram o mesmo das 20:26 (403 · 503 · 401 · 302), lidas duas vezes; a home deu 200; `x-vercel-id gru1`.
- **Reversibilidade**: porta. É só texto de regra, num ramo.
- **CLAUDE.md**: 177 linhas (meta < 200).
