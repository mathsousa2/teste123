---
data: 2026-09-06 18:40 UTC
titulo: A tela de hoje já reprova no contraste — e o terceiro casco desmentiu a regra que eu acabara de commitar
estado: MEDIDO E RENDERIZADO, decisão em aberto
---

## O andaime está no ar

`src/routes/tela-teste-acento-m4.tsx` — **233 linhas**, sem link, sem teste, `ssr: false`, sem
guarda de auth. Quatro tratamentos empilhados, cada um rotulado com o hex e a origem, aplicados
**só no wrapper** (`styles.css` e `registry.ts` intocados). No ar em
`localhost:8080/tela-teste-acento-m4`. `bun run test` → **883**, `tsc` → 0, `build` → 0.
**Nada commitado.**

## 🔴 O achado que não é sobre o futuro: a tela em produção já reprova

Fundos reais medidos: seção `--iron-1 #141518` · popover `--iron-2 #1d1f24` · cabeçalho `#16211c`.

| exige | hoje / C `#b51f14` | A `#4cc38a` | B `#f7f4f0` |
|---|---|---|---|
| texto no «Salvar», 4,5 | **6,04** ✅ | 8,10 ✅ | 17,72 ✅ |
| `text-primary` sobre seção, 4,5 | **2,76** 🔴 | 8,24 ✅ | 16,65 ✅ |
| `text-primary` no chip `bg-primary/10`, 4,5 | **2,64** 🔴 | 7,05 ✅ | 12,87 ✅ |
| `text-primary` sobre popover, 4,5 | **2,49** 🔴 | 7,44 ✅ | 15,04 ✅ |
| `text-primary` sobre cabeçalho `#16211c`, 4,5 | **2,50** 🔴 | 7,47 ✅ | 15,10 ✅ |
| `border-primary` (estado ativo), 3,0 | **2,76** 🔴 | 8,24 ✅ | 16,65 ✅ |

- ⭐ **Duas medições independentes bateram** — a minha, feita da nuvem sobre os hex, e a do Claude
  Code, feita no Mac: 2,76 · 8,24 · ~16,6. **Não é número relatado, é número conferido duas vezes.**
- 🔴 **O «Sr./Sra.» ativo em `conta.tsx:160` está em 2,64:1** e a borda que marca o estado ativo
  não alcança nem o 3,0 de borda. **Isso está no ar, hoje, para 16 pessoas.**
- ⭐ **O vermelho só passa como preenchimento** (6,04 no botão). Como texto e borda, reprova em
  todos os quatro chãos.
- ⚠️ **A armadilha da B se confirmou pelo avesso:** com `--primary-foreground` mantido em
  off-white, o «Salvar» daria **1,00:1** — sumiria mesmo. Trocado para `--iron-0`, dá 17,72.

## O que o Claude Code achou e eu não tinha achado

- ⭐⭐ **`#4cc38a` em `hub.tsx:193` não «encosta» na reserva de `--positive` — É `--positive`,
  byte a byte.** O primeiro nome da pessoa no hub já está pintado com o token reservado a número
  positivo, escrito como literal. **A colisão não seria criada pela opção A: ela já existe.**
- 🔴 **Existe um TERCEIRO casco.** `ferramentas.bts.tsx` carrega paleta inteira própria num objeto
  local (linhas 83–92): chão `#111316`, painel `#191C20`, cartão `#22262B`, linha `#2C3138`, texto
  `#EEF2F5`, apoio `#8A94A0`, e **`#E03E32` — um vermelho que não é o da marca**. Mais `#fff`
  cravado em 8 lugares, duas classes arbitrárias, `focus:border-[#2C3138]` e
  `C_OURO = "#C99A2E"`.
- `conta.tsx` tem **11** ocorrências de `text-primary`/`bg-primary`, não as 4 que eu listei; e
  `conta.tsx:112` repete o par `#0a0a0a`/`#26262a` do quadrado M4.

## ⚠️ Erro meu registrado — e desta vez ele já estava commitado

- **Escrevi «o app tem DOIS cascos» na `design-m4` e commitei** (`0e5c43ef`). **Errado dentro da
  mesma hora.** Corrigido no arquivo (**228 → 235 linhas**), ainda sem commit.
- ⭐ **A lição não é «eu errei o número»** — é que eu **generalizei de duas amostras** logo depois
  de escrever, no mesmo arquivo, que generalizar de uma amostra tinha sido o erro do dia. Duas não
  é uma varredura. **Medir um e concluir sobre os outros se repete até alguém varrer todos.**

## Onde eu discordo da recomendação dele

Ele recomendou **C** (segue vermelho; a estrutura verde distingue) com a condição de que o
vermelho pare de ser texto e borda na área M4. Dois reparos:

- ⚠️ **C não é uma opção, é uma família.** A condição **não diz o que entra no lugar do vermelho**.
  Se for `--foreground`, C **vira a B** em tudo exceto o preenchimento do «Salvar». Se for
  `--muted-foreground` `#8b8f99` (**5,64:1** sobre `--iron-1`, medido por mim), C é de fato
  distinta — ícone discreto, botão vermelho. **Enquanto não fixar, C não é comparável com B.**
- ⚠️ **Faltou uma opção, e o descarte da A não a alcança.** Descartar `#4cc38a` está certo — é o
  hex de `--positive`. Mas **«verde» e «`--positive`» não são a mesma coisa**: a estrutura da área
  M4 já é verde (`#16211c`, `#141b17`) e **não pertence a token nenhum**. Um tom legível *dessa
  família* é do M4 e não gasta hex de ninguém. ⭐ Não é inventar paleta — é completar uma que já
  está no app, cravada em literal.

## Pendências

- ⏳ **Bloco D no andaime** (verde derivado da estrutura) e **C com o substituto fixado**; depois,
  olhar uma vez e decidir.
- ⏳ **Commit da correção «três cascos»** na skill.
- ⏳ **O commit que vale é o da decisão** — toca `styles.css`, e é outra rodada.
- ⏳ **A dívida do BTS** entra na conta, mas não nesta decisão.
- ⏳ Apagar o andaime depois; `routeTree.gen.ts` volta sozinho no próximo build.

