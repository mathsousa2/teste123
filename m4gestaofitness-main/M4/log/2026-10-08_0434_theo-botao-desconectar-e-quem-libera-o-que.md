---
data: 2026-10-08 04:34 UTC
titulo: Botão do admin para desconectar a agenda própria de uma pessoa; o que fica com o Gustavo é escolha dele e se libera por pessoa; #57 no ar junto com o #56 de outra sessão (árvore diferente da medida, só cofre); 123 / 1.870
estado: NÃO no main — ramo theo-desconectar (bd3d42a0 + este registro), saído do main em a60f0eab; sem migration
resumo: desconectarAgendaPropria (uma função para o comando do WhatsApp e o botão do painel: revoga no Google antes de marcar); o #57 entrou depois do #56 (cofre-sincronia, outra sessão) — main ≠ árvore medida, mas só M4/, cofre.md, CLAUDE.md e um script; pasta limpa do bd3d42a0 (main + botão) 123 / 1.870
area: integracao
tipo: registro
---

- **O #57 no `main` (`a60f0eab`)**: a árvore **não** é a de `b3a52adb`, a que eu medi (`ef5f8d95` contra `939f0318`).
  - **Medi antes de alarmar**: entre os dois entrou o **#56 `cofre-sincronia`, de outra sessão** (63 arquivos do cofre que só existiam no clone principal, mais o espelho do Obsidian).
  - `git diff --name-only` fora de `M4/` traz só `.claude/rules/cofre.md`, `CLAUDE.md` (a linha do cofre no §5) e `scripts/espelho_do_obsidian.sh`. **Nenhum código.**
  - A pasta limpa do `bd3d42a0` (o `main` com o botão) dá **123 / 1.870, `tsc` 0**, o mesmo número.
  - Lição: «árvore idêntica» é a régua rápida. Quando falha, `--name-only` diz se é código ou cofre, e a pasta limpa do commit novo fecha.
- **A regra nova do #56**: depois de cada merge, `bash scripts/espelho_do_obsidian.sh` põe o clone principal no `main`, para o Obsidian.
  - Li o script inteiro: para sem mexer se houver arquivo rastreado modificado ou solto diferente do `main`; guarda os soltos idênticos em `.git/espelho-guarda/`; depois `switch main` e `merge --ff-only`.
  - Esta sessão é isolada no worktree e o script mexe no ramo do clone principal. **Não rodei**; o comando foi entregue ao Gustavo.
- **O botão** (`bd3d42a0`):
  - no painel, em cada número com agenda própria, aparece «Desconectar», com confirmação;
  - a server fn `desconectarAgendaDaPessoa` (só admin) chama **`desconectarAgendaPropria`**, que agora é **a mesma função** do «desconectar minha agenda» do WhatsApp: revoga no Google **antes** de marcar `desconectado_em`, e nada se apaga;
  - o log guarda quem desligou, sem o telefone;
  - a pessoa pode conectar de novo pelo WhatsApp se continuar na lista.
  - **Sem teste novo**: a lógica é a mesma que o caminho do WhatsApp já tinha; o que mudou foi a ligação com o painel. A tela não foi lida porque ninguém tem agenda própria ainda, e o botão só aparece para quem tem.
- **A pergunta do Gustavo**: «o que está comigo foi por opção minha, mas eu posso liberar para os outros, certo?» Sim. O que existe para liberar, do mais estreito ao mais largo:
  1. **a chave «pode mandar recados e convites»**, por número, no painel. É o que ele escolheu deixar com ele por padrão;
  2. **o papel «dono» na lista do Théo**: vê e mexe em tudo na **agenda do M4** (que é a da conta Google dele) e sempre pode mandar recados e convites;
  3. **ser admin do M4**: dá o painel do Théo, mas também todos os outros poderes de admin do M4. Liberar só por causa do Théo é largo demais.
- **Reversibilidade**: porta. O botão só desliga; a pessoa reconecta quando quiser.
