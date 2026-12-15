---
data: 2026-10-08 04:36 UTC
titulo: Botão de desconectar no ar em 0ceec6e2 (#58) — árvore idêntica à medida (123 / 1.870); o chunk novo servido na 1ª consulta; o espelho do Obsidian rodado pelo Gustavo, e o único solto é o .claude/launch.json
estado: NO AR em 0ceec6e2 (main); o Théo segue inerte até a configuração
resumo: main 0ceec6e2 = árvore de e98752f4 (5eb8b309…); conta-CyOO6G1J.js com «Desconectar a agenda de» e «Pode mandar recados e convites», x-vercel-id gru1; espelho 3b231a22 → a60f0eab; cofre do clone principal = main arquivo a arquivo (sobram só M4/.obsidian/, ignorado); solto = .claude/launch.json (config local do preview, sem segredo)
area: integracao
tipo: registro
---

- **#58 no `main`**: `0ceec6e2`, com a mesma árvore de `e98752f4` (`5eb8b309…`). A pasta limpa do `bd3d42a0` (o código desse ramo) deu **123 / 1.870**, `tsc` 0.
- **Produção**: o chunk `conta-CyOO6G1J.js` saiu já na primeira consulta, com 1× «Desconectar a agenda de» e 2× «Pode mandar recados e convites»; `x-vercel-id` `gru1`.
  - A tela não foi lida com o botão: ele só aparece para quem tem agenda própria conectada, e ninguém tem ainda.
- **O espelho do Obsidian**: o Gustavo rodou `bash ~/Downloads/m4-repo/scripts/espelho_do_obsidian.sh` e o resultado foi `main 3b231a22 → main a60f0eab`, «soltos que ficam: 1».
  - O guarda não deixa esta sessão rodar git no clone principal (`git -C` foi recusado). Medi sem git:
    - `find M4` no clone contra `git ls-tree origin/main -- M4`: **nenhum arquivo do cofre falta ou sobra**, além dos 5 de `M4/.obsidian/`, ignorados pelo `.gitignore:72`;
    - o repositório inteiro, menos as pastas geradas, passado por `git check-ignore --stdin`: o **único solto não ignorado é `.claude/launch.json`**.
  - Esse arquivo é a configuração do servidor local do app do Claude (m4-dev, dre-natureza, supply). Li o conteúdo: sem segredo, sem registro. Fora do git ele não perde backup de nada e aponta para pastas desta máquina, então fica onde está.
- **O que fica para amanhã**:
  - a configuração do Gustavo: 8 variáveis; APIs Calendar, Meet REST e Drive com consentimento «Interno»; 4 templates na Meta; conectar a agenda do M4 e cadastrar os números; contas @m4gestaofitness para quem vai usar a própria agenda;
  - em aberto: o item 6 (achar horário livre com várias pessoas) e a parte 2 do Théo (os módulos).
  - O `M4/INDICE.md` ainda não tem o subíndice de outubro.
- **Reversibilidade**: nada novo; registro de medição.
