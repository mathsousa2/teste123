---
data: 2026-09-06 17:00 UTC
titulo: O corte conferido — os nove eixos batem em São Paulo
estado: MIGRAÇÃO VERIFICADA, construção ainda não montada
---

## O corte, conferido por mim

**Medido agora, direto no projeto `mfksixaunpfmzbhfwqqq` (`M4 Gestao Fitness`, `sa-east-1`, criado
05/09 01:13) pelo MCP do Supabase, e comparado com o que eu tinha medido antes do corte:**

| eixo | antes do corte | São Paulo, agora |
|---|---|---|
| policies `legal_*` | 23 · `c3cfb442…` | **23 · `c3cfb442…`** ✓ |
| funções `legal_worker_*` | 15 · `75aeec13…` | **15 · `75aeec13…`** ✓ |
| ZERO obrigatório (`anon` **OU** `authenticated`) | 0 | **0** ✓ |
| tabelas `legal_*` / com RLS | 12 / 12 | **12 / 12** ✓ |
| concessões em `public` (anon/auth/total) | 64 / 114 / 135 | **64 / 114 / 135** ✓ |
| constraints de `public` | 294 · `a09a619b…` | **294 · `a09a619b…`** ✓ |
| migrations | 31 | **31** ✓ |
| usuários · cadeias | 16 · 4 | **16 · 4** ✓ |

- ⭐⭐ **O eixo que importa é o terceiro.** Foi ele que, no ensaio de 05/09, acusou **135 de 135
  funções abertas** — a porta escancarada que os outros oito eixos não viam. **No São Paulo de
  verdade ele dá ZERO**, e as concessões de `public` batem exatamente com a origem (64/114/135, e
  não 135/135). **O procedimento de restauração foi corrigido, e o arame prova.**
- ⭐ **Foi para isto que os nove números foram medidos na véspera.** Um eixo novo, criado porque
  um ensaio falhou, virou a prova de que a coisa real deu certo.

⚠️ **O que NÃO ficou provado:** para onde o `query_database` do MCP do Lovable aponta hoje. Ele
devolve exatamente os mesmos nove valores — o que é esperado numa cópia fiel e **por isso não
discrimina**. **Fica pendente antes de qualquer ESCRITA no banco por esse caminho.**

## O que mudou no repositório enquanto eu estava fora

- **38 commits** desde o meu `434e6b1b`. Os dois do `CLAUDE.md` (o meu §6 e o §7 da outra sessão)
  sobreviveram, rebasados como `6a0f662d` e `3e40bec2`.
- **`CLAUDE.md §0` novo, e é a decisão desta conversa:** *«O Claude Code escreve. A Lovable
  publica.»* Código, telas, testes e migrations passam a ser meus, no clone, via GitHub; publicar
  continua sendo ato do Gustavo pela Lovable.
  - ⭐ E o §0 registra o efeito medido da regra vencida: com o MCP do shadcn ligado, um agente
    **listou os 471 componentes e se recusou a instalar um**, citando o próprio `CLAUDE.md`.
    *«Regra que sobrevive à decisão que ela descrevia não é documentação: é obstáculo com aparência
    de autoridade.»*
  - 🔴 E manda **uma sessão por worktree** — a resposta à colisão de 05/09.
- Dois `Revert "Code edited in Lovable Code Editor"`, uma skill `design-m4`, e MCPs novos (shadcn,
  Chrome DevTools).

## O estado da construção — medido, não suposto

| | |
|---|---|
| `git worktree list` | **só a principal.** A regra do §0 está escrita e **ainda não em vigor** |
| árvore de trabalho | 🔴 **suja**: `legalPuro.test.ts`, `contratos.functions.ts`, `upload.ts` — trabalho de outra sessão sobre `extracao_status` («Lido, sem os campos»), **não é meu** |
| `bun` no shell da ponte | **não existe** (`node v22.23.2` e `npm 10.9.8` existem) |
| rede no shell da ponte | **funciona** (`github: 200`) — dá para instalar |
| `node_modules` do clone | **`darwin-arm64`** (`esbuild` é Mach-O) — não roda no shell Linux da ponte |
| espaço | 241 GB livres |
| lockfiles | `bun.lock` **e** `package-lock.json`, os dois de 03/09 16:09 ⚠️ o §5 chama o `package-lock` de fóssil de 26/06 — **a regra pode estar vencida, como o §0 estava** |

⭐ **Conclusão:** para eu construir de verdade falta **um worktree meu com `node_modules` próprio**.
Sem isso eu continuo sem rodar `vitest` — que é justamente o buraco que fez os oito números errados
da sessão anterior.

## Pendências

- ⏳ **Montar o worktree e instalar** — decisão do Gustavo, é a máquina dele.
- ⏳ **Descobrir para onde o `query_database` da Lovable aponta** — antes de qualquer escrita.
- ⏳ **A árvore suja** — é de outra conversa; não tocar.
- ⏳ **Conferir o `package-lock.json`** contra a regra do §5, que pode ter vencido.
- ⏳ **P3–P6**; decisões do §8 do desenho; preencher data e NL no cadastro do ACADEMIA.

