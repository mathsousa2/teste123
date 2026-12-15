---
data: 2026-09-11 05:12 UTC
titulo: As 144 referências ganham índice, a era Lovable entra inteira, e a porteira não tinha régua para a senha que um cético achou
estado: NÃO no main — ramo `saldo-e-contrapartes`, 7 commits à frente de `2d317382` (de `2d15a1d2` a este registro); PR a abrir pelo Gustavo
---

## O que esta sessão fechou

- **Os 61 registros do corte (05/09 à tarde → 08/09) e os 144 documentos de referência saíram do Projeto
  «Gym Finance» do claude.ai** pela extensão do Chrome, um a um, lendo o `<code>` do visualizador em modo
  `</>` — byte-exato (o «kB» do Projeto conta CARACTERES, não bytes; a razão 0,98–1,02 foi a régua de cada
  arquivo). A árvore de acessibilidade dava 144 e 56 onde o DOM dava 149 e 61: ela apaga bullets e linhas em
  branco. **O DOM é a fonte.** Commits `2d15a1d2` e `5e80c276`; 18 redações em 4 referências antes de entrar.
- **O índice conhece os 163 registros — 01/09 a 11/09 sem um dia de buraco** (`1c4a4596`) — e agora **as 144
  referências**, em nove grupos temáticos (`d1fcb587`): 97 vivas, 33 superadas, 14 de método. 80 agentes,
  0 erro, 0 vazio; 330 wikilinks, 0 órfão; `log/` e `referencia/` inteiros no índice por asserção.
- **A era Lovable entrou inteira** (`fee766bf`): 1.875 mensagens (26/06→08/09) em 55 arquivos-dia, 938 prompts
  em 4 arquivos-mês, os dois TSV literais, e o `LEIA-ME_lovable.md`. Os quatro arquivos soltos do Downloads
  são md5-iguais aos do zip de 11/09; o zip de 11/09 tem 20 mensagens e 136 builds a mais que o de 05/09.
  Recomposto sem os cabeçalhos que acrescentei, bate byte a byte com o original redigido.
- **CLAUDE.md remedido em quatro números** (`1ec9641f`): NOVE testes do Legal, não OITO (`correcaoPedida`
  entrou em 08/09); os quatro painéis em 307/1747, 830 e 796 (eram 307/1729, 747, 800 em `b5a5ea60`); e o
  cabeçalho e o §8 paravam de dizer que o acervo vive no Projeto.
- O cofre fechou em **378 `.md`, 32 MB**: 163 registros + 144 referências + 60 da era Lovable + 11 vivos.

## Três achados que não estavam no pedido

- 🔴 **O Lovable continua ligado ao GitHub.** No `lovable_edits.tsv`, 97 das 1.008 linhas são posteriores à
  última mensagem (08/09 13h20) — vão até **11/09 03h25, `2d317382`, o merge do PR #2**. Todas com SHA
  presente no clone: é o Lovable espelhando cada commit, três dias depois de «sair». Hoje é só espelho; o
  risco é o sentido contrário — edição feita lá empurra para o `main`, e push no `main` é publicar (§0).
  A única linha cujo SHA não existe no clone é `3aa0b099` («Apliquou migrations 0033 e 0034», 08/09 13h04):
  o commit do Lovable que a ferramenta de migration reescreveu — o caso do §4.3.
- 🔴 **A senha inicial dos `.p12` de RDP e ARI estava em claro em três arquivos do cofre** — duas referências
  de 25/08 e três pontos do `Documento_Bruto` —, rastreada desde `5e80c276` e `4ec0a59c`, no GitHub. **Quem
  achou foi um cético do workflow, lendo o arquivo inteiro**; a porteira de privacidade (nove réguas) não
  tinha régua para «palavra@dígitos entre crases». Redigida em `d1fcb587`. No histórico continua: é senha
  queimada — o `Finance_Estado_2026-08-21` já mandava reexportar em 21/08.
- ⚠️ **O montador de `1c4a4596` esvaziou «O que está aberto» sem avisar.** Procurava o título «Bloco 1», que
  já não existia; a seção virou string vazia e o índice foi commitado assim. Nenhuma asserção cobria
  «seção preservada não pode ficar vazia». Restaurada de `5e80c276` em `d1fcb587`, com a nota do buraco de
  05–08/09 trocada por «fechado».

## Erros do assistente

- 🔴 **Imprimi a senha na conversa — pela fresta da minha própria máscara.** Para classificar tokens sem
  lê-los, mascarei `[A-Za-z0-9]{8,}` e imprimi a linha «visível»; o token tinha 5 letras, um `@` e 3
  dígitos — passou inteiro. O classificador ao lado dizia «OPACO len=9» corretamente, e a linha ao lado
  mostrava o valor. **Duas expressões diferentes para «o que é sensível» e «o que se esconde» é uma fresta
  garantida.** A régua que sobra: a máscara é UMA expressão, a mesma que detecta, testada num caso sintético
  com a FORMA do alvo antes de imprimir qualquer linha real. O §9 foi violado pelo meu tooling, não por
  decisão — e isso não o torna menos violado.
- **Escrevi um hash de commit de memória no CLAUDE.md** (`6db0cc8e` para a entrada da convenção; era
  `e7e85282`). Peguei no `git log -- arquivo` segundos depois, antes do commit. É o parágrafo do §1 sobre
  número que entra medido ou não entra — repetido por mim, no arquivo que o ensina.
- **O gerador do script do workflow trocou `log/`→`referencia/` globalmente ANTES de uma substituição
  exata que continha `log/`** — a asserção falhou e eu li o sintoma errado (o `\n` da f-string) por uma
  rodada. Ordem de substituição é dado; global vai por último.
- **Um cético devolveu caminho absoluto no campo `arquivo`, e a ordem alfabética das fatias de coerência
  virou mistura** (`/Users/…` ordena antes de `A`). O montador já usava `basename`, então nada quebrou —
  mas as fatias «vizinhos partilham tema» não valeram, e o índice usou um mapa temático curado (cada
  arquivo em exatamente um grupo, medido) em vez do agrupamento do workflow.
- Da fase anterior, já registrada em `2026-09-11_0321`: aceitei «fica onde está» sem medir; a varredura dos
  88 não tinha e-mail; «9 commits à frente» eram 8; `index.lock` órfão de outra sessão (00h37, 0 bytes).

## Reversibilidade

- Fatiar a conversa do Lovable por dia: **reversível** — os zips originais ficaram no Downloads, e a
  recomposição é um `join`. As redações também: o original sem redação existe fora do git.
- Reconstruir o índice: **reversível** por git; o montador guarda cópia (`INDICE_antes_refs.md`).
- A senha no histórico do git: **não reversível sem reescrever `main`** — que é publicar (§0) e quebra
  todo clone. O caminho é o outro: **trocar a senha, não a história.**
- Desligar o Lovable do GitHub: **reversível** (religa-se); não apaga projeto nem histórico.

## O que fica com o Gustavo

- Desligar ou manter o espelho Lovable ↔ GitHub (Settings → GitHub, no Lovable).
- Reexportar os `.p12` de RDP e ARI com senha nova — se ainda não foi feito depois de 21/08 (não medi:
  o cofre da Fly não se lê daqui, e não deve).
- Abrir o PR do ramo `saldo-e-contrapartes` (7 commits; `gh` não existe aqui).
- Os três `.env` dos worktrees ainda apontam para o Lovable; o seletor de cofres do Obsidian ainda lista
  `m4-repo` (raiz) e `Downloads/M4`; 14 registros de 09–11/09 nunca subiram ao Projeto — decidir se o
  Projeto continua sendo uma casa ou vira arquivo morto.
