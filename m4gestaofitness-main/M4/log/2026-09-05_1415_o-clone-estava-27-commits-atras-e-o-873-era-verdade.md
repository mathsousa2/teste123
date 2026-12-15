---
data: 2026-09-05 14:15 UTC
titulo: O clone estava 27 commits atrás — e o 873 era verdade
estado: MEDIDO pelo Claude Code no terminal · nada a corrigir · MUDA a Fase 7 do corte
---

Primeiro uso do Claude Code no repositório, e ele encontrou em vinte minutos uma coisa que
esta conversa não tinha como ver.

## A cadeia inteira, e onde cada um errou

1. ⭐ **Ele mediu em vez de acreditar.** Rodou o `vitest` e o `grep` do §1 e achou **863** onde o
   `CLAUDE.md` dizia **873**, e **840** onde dizia **841**.
2. 🔴 **Mas concluiu errado, por não saber que a árvore era velha.** Ofereceu duas hipóteses — «o
   L92 não chegou ao main» ou «o 873 entrou sem execução» — e faltou a terceira.
3. ⚠️ **Eu quase deixei corrigir.** Só olhei o `.git/FETCH_HEAD` porque o número me pareceu caro
   demais para corrigir sem conferir: **último fetch às 02:00**, `origin/main` conhecido parando em
   `21604048`, de 01:27. Os prompts L92 e L93 são de 01:48 e 02:16.
4. ⭐ **O fetch respondeu: o clone estava 27 commits atrás.** O L92 existe, os testes existem, **o
   873 é legítimo.** Nada a corrigir.

⭐⭐ **A pergunta que faltava não é «quantos testes?», é «medido em qual árvore?».** Um número medido
numa cópia desatualizada é tão errado quanto um número inventado — e parece mais confiável, porque
veio de uma execução de verdade.

## 🔴 Mas o 873 entrou pela minha mão, e isso é outro defeito

`git log -S "873 testes" -- CLAUDE.md` aponta para **`5a1426a2`** — o meu commit do §7, das 02h02.
Eu não escrevi essa linha: ela era **edição não commitada de outra sessão**, e o meu
`git add CLAUDE.md` levou junto. O diff mostra **66 linhas adicionadas** quando as minhas eram
cerca de 50.

⚠️ **`git add <arquivo>` num clone compartilhado commita o que outra sessão deixou pendente — e o
autor do commit passa a responder por um número que nunca mediu.** Eu registrei esse mecanismo no
commit seguinte (`434e6b1b`) sem perceber que ele já tinha me pegado no commit anterior.

## O estado do clone, que ninguém tinha medido

```
local  ->  2 commits que NAO existem em nenhum branch remoto (5a1426a2, 434e6b1b)
origin ->  27 commits que o clone nao tinha
CLAUDE.md do origin/main ainda diz 863; a linha do 873 nasceu num dos meus dois commits
```

**Os dois lados divergiram.** Reconciliar é trabalho de outro dia, e provavelmente com conflito no
`CLAUDE.md`.

## 🔴 O que isso muda no corte de hoje

**A edição do `.env` e do `config.toml` NÃO passa por este clone.** Ele está 27 commits atrás e 2
à frente; um commit de corte feito aqui nasceria de uma árvore que não é a verdade.

⭐ **A edição vai no editor da Lovable, em `Code`** — que é exatamente o que o passo a passo oficial
manda («In your Lovable project, go to Code. Locate `.env` file»). Some a divergência do problema, e
a mudança chega ao lugar de onde o app é publicado.

## Sujeira que eu deixei, e a regra que sai disso

O `index.lock` e o `maintenance.lock`, mais três `tmp_obj_*`, todos carimbados **02:02** — o minuto
do meu commit. A ponte não tem permissão de apagar arquivo, então o git escreve e não consegue
limpar.

⭐ **O Claude Code diagnosticou sozinho e acertou a origem:** achou um único descritor aberto,
`com.apple.Virtualization.VirtualMachine`, em modo leitura — a VM desta conversa, não um escritor
travado. Concluiu que o lock era resíduo e não trabalho em curso, e removeu com razão.

⚠️ **Regra nova: naquele clone, git é do terminal.** Esta conversa lê arquivos e para de rodar `git`
lá enquanto o Claude Code estiver aberto. Dois agentes numa pasta já custaram um commit com número
não medido.

## Pendências

- ⏳ Reconciliar `main` local com `origin/main` (27 atrás, 2 à frente), com conflito provável no
  `CLAUDE.md`. **Depois do corte.**
- ⏳ Confirmar que o total no `origin/main` é exatamente 873 — só foi verificado que teste foi
  acrescentado. Cabe num worktree separado, sem tocar na árvore. Não é urgente.

