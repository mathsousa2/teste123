---
data: 2026-11-11 23:41 UTC
titulo: Publicada no main a identidade M4 — home, login, carregamento, área M4, ferramentas, projetos, ícones e aparência
estado: NO AR (push no main) — ramo landing-marca avançado em fast-forward sobre 5c24a5c4
resumo: «pode postar» do Gustavo; main era a base do ramo, push sem merge; suíte 137 arquivos / 2.060 testes na pasta limpa; projetos-jabaquara-rev00 NÃO foi junto.
area: infra
tipo: registro
---

- **Autorização** — «por fim, pode postar. só verifique antes se ao baixar o app versão web vem com o novo ícone» (11/11). Ícone verificado e cache renovado (sw `m4-assets-v3`) — ver o registro anterior.
- **Últimos ajustes pedidos antes do push** — fita «muito tempo travada» → contínua após ~1,8 s de leitura; Instagram @m4gestaofitness no aviso do topo, no «Fale com a M4» e no rodapé.
- ⚠️ **A bio do Instagram diz «Inovação NA gestão»; o site diz «Inovação DA gestão»** (texto que ele passou). Avisado; ele decide qual padronizar.
- **Medições no commit publicado (pasta limpa, `git archive`)** — `bun install --frozen-lockfile` ok; `tsc` = 0; `vite build` ok; vitest **137 arquivos / 2.060 testes** passando (era 129 / 1.966 no CLAUDE.md em 35b954d0 — o número cresceu no main antes deste ramo; este ramo não acrescentou teste); `routeTree.gen.ts` com 0 `tela-teste`.
- **Como foi** — `origin/main` = `5c24a5c4` = base do ramo → push `landing-marca:main` em fast-forward (sem merge, sem `--force`).
- ⚠️ **O ramo `projetos-jabaquara-rev00` (Jabaquara «normas») NÃO foi publicado** — continua no preview. Ao levá-lo ao main, a `JabaquaraTela.tsx` conflita: aplicar o casco M4 na versão dele (script `casco_projeto.py` da sessão; a mesma troca feita nas outras 5 telas).
- ⏳ **Depois do merge** — `bash scripts/espelho_do_obsidian.sh` no clone principal (ele está no ramo do Jabaquara com arquivos soltos; o script para sozinho se não puder avançar).
- **Reversibilidade** — porta, não alçapão: `git revert` do intervalo `5c24a5c4..<este>` volta tudo; nenhuma migration, nenhum dado de banco tocado.
