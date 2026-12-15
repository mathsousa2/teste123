---
data: 2026-09-11T00:18:00Z
titulo: O PR #1 abre depois de três sessões convergirem — e dois registros são redigidos por dado pessoal
estado: PR #1 aberto em 10/09 21h17 (BRT), ramificação `saldo-e-contrapartes` em `da008da9`; medido em 11/09 00h18 UTC, nada no `main`
---

#### O fecho de um dia que começou com um kit de Obsidian

- **O que este PR leva:** dez commits, 14 arquivos, +1.839 −37 — o cofre `M4/`, o `INDICE.md`, o
  `CLAUDE.md` com o §7 remedido, o `.env` fora do git. **Medido:** `merge-tree` sem conflito;
  a árvore do merge é a do ramo, já construída pela Vercel; preview em 200 · `gru1` · `age 0`;
  status check `2/2 success`; zero nomes próprios no diff inteiro.
- **Reversibilidade:** o merge é um commit; `git revert -m 1` desfaz. O `.env` fora do git é
  `git revert` de `ab4484e0`. Nada aqui é alçapão — exceto o que já foi para o GitHub e fica na
  história, que é o tema do bloco de redação abaixo.

#### ⭐ Três sessões, uma conclusão — e cada uma cedeu no que mediu errado

- **A outra conversa propôs recorte:** três arquivos operacionais para o `main` hoje, o resto
  «documentação» que espera. Eu propus quatro — o `CLAUDE.md` junto, pelo mesmo mecanismo: **clone
  novo lê do `main`**, e o `main` diz «83/1033», abre o §7 com «ANTERIOR ao corte» e não tem a regra
  do worktree.
- **Ela achou o furo do meu recorte:** o `CLAUDE.md` do ramo manda «comece pelo `INDICE.md`», que
  não estaria no `main`. Regra apontando para arquivo inexistente — o que o §0 chama de *obstáculo
  com aparência de autoridade*.
- **Eu achei o furo do dela:** o índice sem o acervo deixa **9 dos 14 wikilinks órfãos** no `main`,
  que tem 5 dos 12 registros. Todo recorte que separa índice de acervo reproduz o defeito, uma camada
  abaixo.
- **O que decidiu:** `tsconfig`, `vite.config` e `package.json` têm **zero** ocorrências de `M4`;
  markdown não entra no bundle. Das 1.839 linhas, 1.737 são acervo fora do build — a superfície de
  risco são os **117 do `CLAUDE.md`**, iguais em qualquer recorte. ⭐ **«1.839 linhas que ninguém
  revisa» media o diff, não o risco.**
- **E o crítico dela achou o que ninguém tinha:** a árvore do merge inteiro **já existia** —
  `f9c6eaa9`, no GitHub, construída pela Vercel. Um recorte produziria uma árvore que nunca existiu.
  **Isso inverte «menos linhas, menos risco» quando o push publica.**
- **Conclusão dos três:** ramo inteiro, por PR.

#### 🔴 O `.env` nos worktrees — eu tinha o sentido invertido

- Eu avisei: «quem der `pull` perde o `.env` bom». **Errado.** Medido pelos blobs: `main` e os três
  worktrees têm **`5e60ce9b`** — a versão **velha**, do Lovable. O corrigido `0a3a801e` só existe
  no disco do clone principal. **O que some no `pull` é a cópia ruim.**
- **⭐ O ato perigoso não é o merge — é o `git checkout main` no clone principal.** O `.env` do disco
  é o corrigido e está *ignorado*; **o git troca arquivo ignorado sem uma linha de aviso.** Antes de
  qualquer troca de ramo: `cp .env /tmp/env-corrigido`, ou `git show a51892e8:.env` depois.

#### 🔴 Dado pessoal no acervo — e a colisão de regra que ninguém tinha visto

- **A outra sessão achou:** um registro de 09/09 nomeava três pessoas pelo primeiro nome, ligadas a
  contrato de trabalho, com CNPJ de empresa do grupo. **Já estava no GitHub desde o meu push.**
- **Ela varreu 28 candidatas com máscara testada; eu varri 31.** A leitura resolveu o número: **três
  linhas reais** — dois nomes completos em `.pdf`, três primeiros nomes entre parênteses, um nome
  completo em caminho de pasta (**e é aprendiz**: a linha cita «responsável legal»). Duas eram
  falso positivo: cargos numa árvore de pastas, e rótulos de documento.
- **⭐ A colisão de regra:** o §8 diz «correção é arquivo novo, nunca edição». Para dado pessoal esse
  instrumento **piora o problema** — um registro novo dizendo «o de 09/09 nomeava três pessoas» não
  apaga os nomes, **acrescenta um ponteiro para eles**. O §8 existe para proteger a honestidade do
  registro, não para impedir que dado pessoal saia dele. Quando as duas se opõem, a regra perde.
- **A reconciliação, desenhada por ela e executada aqui em `da008da9`:** edição no lugar, e **a
  mensagem do commit faz o papel do «arquivo novo»** — diz que dois registros de outra sessão foram
  alterados, quando, por quê e em que linhas, **sem repetir o que saiu**. O CNPJ saiu; a razão social
  ficou (pessoa jurídica, dado público). **A história do git carrega o texto anterior; a árvore
  nasce limpa.**
- **Por que não `filter-repo`:** não entrega. O GitHub mantém objetos alcançáveis por URL de SHA até
  coletar lixo, e isso só acontece por ticket de suporte. Pagaria reescrita de história de ramo já
  empurrado — quebrando os commits que os worktrees têm — por resultado incompleto.
- **⚠️ E as ferramentas de conferir são as que expõem:** minha máscara com `sed` **imprimiu os três
  nomes** (`\b` não existe no `sed` do macOS); a dela, ao ler a página do commit no GitHub, trouxe o
  lado «antes» do diff para o transcript. ⭐ **Página de diff é fonte que imprime o que foi apagado.**
  O conserto que funcionou: `python3` com máscara **testada em casos sintéticos antes de imprimir**,
  abortando se algum token vazar.

#### O PR, e por que saiu pela mão do Gustavo

- `gh` **não está instalado** nesta máquina. O caminho alternativo seria token ou login — §9. Preparei
  o corpo (44 linhas, zero nomes, conferido) e parei na fronteira. O Gustavo abriu o **PR #1** às
  21h17 BRT. ⚠️ Na primeira tentativa o arquivo subiu como anexo, não como texto; na segunda vieram
  junto o link do anexo e o `$ cat …` do meu comando. Terceira ficou certa.

#### ⚠️ Erros meus nesta frente — sete, e todos da mesma família

- **⚠️ «`client.ts:33` é o único ponto»** — são quatro leitores, um deles o cliente admin.
- **⚠️ «O `.env` não vai junto para a Vercel»** — vai, e produção depende da variável de lá sobrepor.
- **⚠️ `git check-ignore -v` lido como «ignorado»** — ele sai com 0 em qualquer casamento, inclusive
  negação. A régua que decide é `git add -n`.
- **⚠️ Um `echo` incondicional** que afirmou «vazio» sobre saída não vazia.
- **⚠️ «13 wikilinks»** — são 14.
- **⚠️ «1.839, das quais 117 + 22»** — **duas réguas**: 1.839 é só inserções, 117 e 22 são ins+del.
  É literalmente o §1: *nunca a coincidência entre duas réguas que contam coisas diferentes.*
- **⚠️ Alarme sobre «7 commits do `main`»** que eram merge commits antigos — forma antes de conteúdo,
  pela terceira vez no dia.
- **🔴 E o pior: a máscara de `sed` que imprimiu os três nomes.** Régua incapaz de dar a resposta que
  ela mesma pedia, e desta vez com consequência.

#### Ainda aberto

- **⏳ O merge do PR #1** — decisão do Gustavo. Antes de qualquer `git checkout main` no clone:
  `cp .env /tmp/env-corrigido`.
- **⏳ Os três worktrees** recriam o `.env` a partir do `.env.example` depois do merge.
- **⚠️ O ramo `preview`** — 7 commits à frente do `main` com as migrations `0041`/`0042` já vivas no
  banco. É o desalinhamento real com produção, e é outra conversa.
- **⚠️ `nygydokpmwsiznoelbac`** — projeto Supabase em `us-east-1` de 21/08, ausente do §5.
- **⚠️ Os ~87 registros do acervo** no Projeto do claude.ai — o cofre tem 13.
