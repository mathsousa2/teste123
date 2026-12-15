---
data: 2026-09-26T03:15:00Z
titulo: Vila Prudente — meia esquina v1 e v2 no ramo vilaprudente-meia-esquina, aguardando merge do Gustavo
estado: APLICADO E CONFERIDO, falta publicar
---

- **Pedido (Gustavo)** — "coloque /vilaprudentemeiaesquina/ no m4 /projetos/ e o que fizemos o ajuste da meia esquina como /vilaprudentemeiaesquinav2/". Depois: "estou falando de m4gestaofitness não do localhost".
- **Rotas**:
  - `/projetos/vilaprudentemeiaesquina` → `versaoFixa="esquina-alinhada"`: academia e recepção recuadas 6,43 m, andar de 740 m², 52 vagas.
  - `/projetos/vilaprudentemeiaesquinav2` → `versaoFixa="esquina-meia-junto"`: recepção e academia recuadas 7,675 m, andar de 710 m², recepção de 69 m², 52 vagas.
  - Arquivos `src/routes/projetos.vilaprudentemeiaesquina.tsx` e `…v2.tsx`, públicos para convidado, como `/projetos/vilaprudente`.
  - **Não há menu de projetos no M4** (grep em `src`): as páginas vivem só pela URL.
- **Commit `894ed411`** no ramo `vilaprudente-meia-esquina`, sobre `origin/main` = `e2c12761` (PR #25). Já está no GitHub (`git push -u origin`).
- **Conferido antes do commit**:
  - `prettier --write` e `eslint` nos 6 arquivos, sem erros.
  - `tsc`: nenhum erro nos arquivos do Vila Prudente.
  - `vitest run src/lib/projetos`: **13/13**.
  - `npm run build` completo.
- **Teste atualizado** em `src/lib/projetos/__tests__/vilaprudente.test.ts`:
  - Estacionamento agora é `["vagas", "travadas"]`.
  - Caso novo: travadas abrem desligadas.
  - Falhou antes da atualização, pela camada nova. Mudança intencional.
- ⚠️ **O commit leva junto a versão `sem-corredor` (sem farmácia · corredor novo)** — ela já estava no worktree, sem commit, quando a sessão começou (ramo `vilaprudente-sem-farmacia`), e ocupa os mesmos arquivos que as versões novas.
- ⚠️ **Preview da Vercel não conferido** — `list_deployments` do projeto `m4-repo` (`prj_PvcOeywBIgmUnhcUJZKuiVBUb6se`) respondeu 403, sem permissão. Não há `gh` no Mac, então o PR não foi aberto por aqui: o link de comparação foi passado ao Gustavo.
- ⚠️ **Falta** — o Gustavo abrir e mergear o PR. Depois, conferir as duas URLs em produção, sem sessão.
