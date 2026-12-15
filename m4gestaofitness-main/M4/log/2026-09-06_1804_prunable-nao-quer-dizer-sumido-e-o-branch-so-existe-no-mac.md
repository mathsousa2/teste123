---
data: 2026-09-06 18:04 UTC
titulo: «prunable» não quer dizer sumido — e o branch com o trabalho da outra conversa só existe no Mac
estado: MEDIÇÃO, nada mudado
---

## O que eu medi, da árvore principal, às 18:03 UTC

```
git --no-optional-locks worktree list
/…/mnt/Downloads/m4-repo              ef7bee0f [main]
/sessions/rcw-01y8yekf…/wt-m4-legal   bee8eb58 [claude/m4-legal] prunable
```

- ⭐ **`prunable` aqui é artefato de ponto de vista, não estado do worktree.** O worktree da outra
  conversa mora no **scratch da VM dela** (`$HOME/wt-m4-legal`, fora de `mnt/`), e **cada sessão
  tem o seu próprio `/sessions/<id>/`**. Da minha sessão aquele caminho **não existe** — então o
  git conclui que sumiu. Ele não sumiu.
- 🔴 **`git worktree prune` rodado de qualquer outra sessão desregistraria um worktree vivo**, e o
  git da outra conversa quebraria no meio do trabalho dela. **Não rodar.**
  ⭐ **O `.git` é compartilhado; o `$HOME` não é** — e o `worktree list` mistura os dois.
- ⭐ **O trabalho está a salvo.** `git log main..claude/m4-legal`, lido do `.git` compartilhado,
  devolve os dois commits: **`bee8eb58`** (*CLAUDE.md: mv onde rm não funciona, a premissa do
  «enquanto», e o total medido*) e **`4ed82c3c`** (*papelPadrao decide por «já tem principal»*).
  Os objetos vivem no `.git` do clone, não no worktree.
- ⚠️ **E vivem só ali.** `git branch -r` tem **zero** refs com `m4-legal`: o branch **nunca foi
  para o origin**. **Perder o clone do Mac é perder os dois commits.**
- **A árvore principal está limpa em `ef7bee0f`**, intocada. O isolamento por worktree está
  funcionando como desenhado: a outra conversa fez dois commits **sem encostar aqui**.

## A regra que sai

- ⭐ **Worktree de outra sessão sempre aparece `prunable` desta.** Se um dia for preciso limpar
  registro de verdade, **conferir com a outra conversa antes** — nunca pelo rótulo.
- Somado ao achado das 17:40 (*`mv` funciona onde `rm` não funciona*): **a árvore compartilhada não
  é lugar de rodar git de manutenção**. Leitura com `--no-optional-locks`, e só.

## Pendências

- ⏳ **`git push origin claude/m4-legal`** continua esperando a decisão do Gustavo — junto com a
  opção **B** do `papelPadrão`, que a outra conversa recomendou. Enquanto não for, o trabalho de
  duas sessões tem **uma cópia só**, num clone que já esteve 29 commits atrás uma vez.
- ⏳ **O push pela ponte nunca foi testado.** A rede da VM responde `github: 200`, então **vale
  medir** em vez de repetir a regra do §6 de cor.

