---
data: 2026-09-23 13:51 UTC
titulo: /projetos/vilaprudente publicado — PR #16 no main
estado: NO AR em ec123e6e
resumo: O Gustavo fez o merge do PR #16 (ec123e6e); o main contém b49aa70c sem diferença em src/package.json/bun.lock.
area: infra
tipo: registro
---

- O push direto para o main foi bloqueado pelo classificador do Claude Code (Production Deploy), como em 14/09. O caminho foi o PR aberto pelo Gustavo.
- Medido: origin/main = ec123e6e (merge do PR #16), b49aa70c é ancestral dele, e git diff b49aa70c..origin/main em src, package.json e bun.lock é vazio.
- NÃO medido: a tela em https://m4gestaofitness.com.br/projetos/vilaprudente. Ela pede login, e a consulta ao host também foi bloqueada pelo classificador. Falta o Gustavo abri-la logado, no desktop e no celular.
- Pendente: ficha em src/lib/tools/registry.ts, se a página tiver de aparecer na prateleira. A skill m4-prompt-e-conferencia foi reescrita sem Lovable, mas só vale depois de subida no claude.ai (zip em ~/Downloads).
- Reversibilidade: git revert ec123e6e -m 1 no main, nada no banco.
