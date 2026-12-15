---
data: 2026-09-10T16:54:00Z
titulo: O cofre do registro ganha um lugar só e um índice curado — e o kit vendido não entra
estado: commitado em `12eaad9f`, ramificação `saldo-e-contrapartes`; medido em 10/09 às 16h54 UTC, nada no `main`
---

#### A pergunta que abriu a sessão

- **O Gustavo comprou um kit «segundo cérebro» para Obsidian** e perguntou se era seguro. A resposta
  medida: **é**, e por um motivo simples — **não existe código nele**. São 33 arquivos de texto.
  Medido: zero executável, zero `curl`/pipe para shell, zero caractere invisível, zero symlink,
  zero path traversal, zero JavaScript. O zip e a pasta no disco são **idênticos**.
- **⭐ A pergunta seguinte foi a que valeu:** «dá para aproveitar alguma coisa?». Auditoria de
  21 agentes, dez componentes julgados, com cético em cima de cada veredito.

#### A decisão: nenhum arquivo do kit entra, e o argumento que a fechou

- **Placar: 3 nocivos, 1 redundante, 6 «adaptar» — e o cético derrubou os SEIS**, cada um com o
  equivalente nomeado no disco. `/end-session` já é a skill `m4-documento-vivo`, mais exigente.
- **🔴 Como SISTEMA o kit é incompatível com o §8.** Medido: **três dos oito comandos sobrescrevem
  o mesmo `_memory/current-state.md`** (`braindump.md:53`, `end-session.md:14`,
  `weekly-review.md:81`) — arquivo de estado único e mutável, sem isolamento por sessão. É a
  colisão de 05/09 transformada em arquitetura.
- **🔴 E a linha 254 do `CLAUDE.md` dele manda o agente reescrever o documento que o governa**
  («Se algo neste arquivo estiver desatualizado ou errado, atualize»), com a linha 4 chamando o
  arquivo de «lei». É o dia de 04/09 — quando quase reescrevi o nosso `CLAUDE.md` por cima de uma
  cópia velha — virado regra permanente.

#### ⭐ Três ideias sobrevivem, e nenhuma é um arquivo do kit

- **⭐ Reversibilidade.** O kit exige no formato de decisão «data + contexto + decisão + raciocínio
  + o que mudou + **reversibilidade**». Medido: `grep -ic "revers"` no nosso `CLAUDE.md` dá
  **0 em 754 linhas**, e o frontmatter do registro é `data / titulo / estado`. Este projeto é feito
  de atos irreversíveis — push no `main` **é** publicar, `DROP`+`CREATE` apaga a ACL, releitura
  perde conferência, `ALTER TYPE ADD VALUE` — e não registra em lugar nenhum se dava para voltar.
- **O mapa portátil.** O cérebro do M4 mora em **dois hospedeiros** — o clone no Mac e o Projeto do
  claude.ai — e nenhum artefato de um lado descreve o outro.
- **⚠️ A camada de decisão de negócio, julgada pelo verbo errado.** Eu tinha descartado o módulo
  como «freelancer que vende site». O julgamento correto: não é *vender*, é **decidir**. As decisões
  de operação (migrar para o Santander, a taxa 2,00% × ~0,75%, os R$ 2,5 mi entre empresas) vivem
  só nas cinco memórias automáticas — **um acervo que o agente escreve e o Gustavo não autora**.

#### O cofre: um lugar só

- **Medido no início: os 8 registros de 09/09 estavam em duas pastas DISJUNTAS** — 5 em `M4/log/`
  e 3 soltos em `~/Downloads/m4-log/`, fora do git, na raiz do `Downloads`. Zero em comum.
- **Feito e commitado em `12eaad9f`:** os 3 órfãos entram em `M4/log/`; `HANDOFF_leitor.md` sai da
  raiz do repo para `M4/`; `.gitignore` ganha `.obsidian/` em qualquer nível.
- **Raiz do cofre = `m4-repo/M4/`, não `~/Documentos`.** Assim o git é o histórico, o repositório
  privado é o backup, o Obsidian não indexa os **3.440** arquivos `.md` do código, e nenhuma cópia
  dos números do banco sai da máquina por serviço de sync.
- **⚠️ Armadilha encontrada e desarmada:** o Obsidian criou **dois** `.obsidian/` no mesmo minuto —
  um em `M4/` e um na **raiz do repo**. Apagado com autorização do Gustavo. ⚠️ **Mas o seletor de
  cofres dele ainda lista `m4-repo` e `Downloads/M4`** — um clique ali reindexa o repositório
  inteiro. Fica pendente, é ato de pessoa na interface.

#### ⭐ O `INDICE.md` — a camada curada, que é o contrário do log

- **O argumento que o justificou:** o registro é append-only por regra (§8) e por isso **nunca se
  corrige**; o `CLAUDE.md` é curado e por isso **pode**. Os dois corpora precisam de tratamentos
  opostos: o curado chega inteiro, o append-only precisa de índice — senão carregá-lo é carregar
  toda afirmação já superada com o mesmo peso da atual.
- **Medido: 5.849 bytes de índice para 72.442 de acervo = 12,4×.** O `MEMORY.md` da memória
  automática dá **12,7×**. O mesmo desenho chegou na mesma proporção sozinho.
- **Os 9 wikilinks resolvem** — zero órfãos, conferido arquivo a arquivo.

#### 🔴 Achado: três `estado:` estão superados, e os buracos estão em produção

- **Medido em 10/09 com `git branch --contains`:** os commits **`10001cd1`** (registro das 19h09),
  **`079a5f7c`** (19h56) e **`4be3888c`** (20h13) **já estão em `origin/main`** — e o das 19h09
  ainda diz «nada no `main`» no frontmatter.
- **🔴 Como push no `main` é publicar (§0), os seis buracos que o registro das 19h09 lista como
  «ainda abertos» estão em produção agora** — inclusive o quinto destino `cadastro`, gravável no
  `banco_conciliacoes_destino_ck` e invisível para o `banco_conciliado_por_linha`.
- **⭐ A lição:** `estado:` é uma afirmação sobre um mundo que se move, congelada na hora da escrita.
  Só a camada curada pode corrigi-la. Está no `INDICE.md`.

#### ⭐ Achado novo: worktree fica com memória ZERO

- **A chave da memória automática é literalmente o caminho do diretório de trabalho**, com as barras
  viradas em traços. Medido em `~/.claude/projects/`:

  | chave | memórias |
  |---|---|
  | `-Users-gustavomedeiros-Downloads-m4-repo` | **6** |
  | `…m4-repo--claude-worktrees-legal-trabalhista` | **0** |
  | `…m4-repo--claude-worktrees-parcelas-variaveis` | **0** |

- **⭐ Isto fecha um laço:** a sessão `legal-trabalhista` é exatamente a que deixou os 3 registros
  órfãos, porque o worktree não tem `M4/log/`. Ela perdeu **duas** coisas pelo mesmo motivo —
  o destino do registro **e** a memória inteira — e só uma estava registrada.
- **⚠️ Consequência para o §0:** «uma sessão por worktree» resolve a colisão de escrita e **cria**
  a perda de memória. As duas coisas são verdadeiras ao mesmo tempo e o `CLAUDE.md` só diz uma.

#### ⚠️ A contagem da suíte tem TRÊS números vivos ao mesmo tempo

- **`CLAUDE.md:112` diz 83 arquivos / 1033 testes.** **`M4/log/…2031:13`, do mesmo dia e do mesmo
  repositório, diz 88 / 1139.** Um agente relatou **92 / 1219** em 10/09 — **eu não verifiquei**, e
  o §1 diz que relatório não é medição, «nem o meu, nem o de outro agente».
- **⚠️ Registro a contradição em vez de escolher.** A régua que decide é `git archive <ref> | tar -x`
  em pasta limpa + `bun install --frozen-lockfile` + `bunx vitest run --root . --dir src`.
- **🔴 Não rodar `vitest` na árvore principal enquanto houver andaime:** o plugin do TanStack regrava
  o `routeTree.gen.ts`, que hoje tem **169** ocorrências de `tela-teste`. Por isso ele ficou fora do
  commit `12eaad9f` — conferido: 0 ocorrências dele no commit.

#### ⚠️ `M4/CONVENCAO_documentos.md` não existe no disco

- O §8 manda seguir esse arquivo. Medido: `M4/` contém só `log/`, o `HANDOFF` e o `INDICE`. Ele deve
  estar no Projeto do claude.ai, junto com o acervo de ~87 registros que este clone não alcança.

#### ⚠️ Erros meus nesta sessão

- **⚠️ Levantei alarme por artefato do meu próprio instrumento.** Meu primeiro scan do kit acusou
  `U+00AD` (soft hyphen) em quase toda linha de todos os arquivos — a técnica clássica de esconder
  texto do `grep`. Era falso: rodei `perl` **sem `-CSD`**, então o byte `0xAD` do «í» de «princípio»
  foi lido como soft hyphen. Com decodificação correta: **zero**. É o §1 outra vez — levantar alarme
  pela forma, antes de ver o conteúdo. ⭐ **A lição concreta: `perl` sem `-CSD` lê UTF-8 como bytes,
  e todo acento vira falso positivo.**
- **⚠️ Repeti «as duas de antes» várias vezes sem nomeá-las**, e o Gustavo teve de perguntar o que
  eram. Pendência que não se renomeia em cada menção vira ruído, não lembrete.
- **⚠️ Julguei o módulo de negócios do kit pelo verbo errado** («vender» em vez de «decidir») e
  precisei corrigir a conclusão que já tinha entregado.

#### ⚠️ Erros dos agentes que a própria auditoria pegou

- **⭐ Um cético pegou um número FABRICADO num gancho do índice:** «o cadastro explica 20 das 73
  linhas» era aritmeticamente impossível — **R$ 316.486,69 não cabe dentro de R$ 105.277,21**. Dois
  pares de números justapostos no registro viraram um subconjunto que ninguém mediu. O gancho foi
  reescrito. É exatamente o defeito que o §1 descreve: explicar a diferença em vez de medi-la.
- **⚠️ A auditoria mediu TRÊS corpora diferentes como se fossem um** — 5 arquivos, 87 e 96 — porque
  o clone tem 5 e o acervo está no Projeto. Todo «o M4 não tem X» dela pode estar medindo a ausência
  de X **neste clone**. Vale como ressalva sobre as conclusões dela, inclusive as que aceitei.

#### Ainda aberto, em ordem de valor

- **⚠️ Os ~87 registros do acervo** estão no Projeto do claude.ai. Enquanto não descerem, o cofre é
  a janela de um dia e meio, não a memória do projeto.
- **⚠️ O §8/§10 do `CLAUDE.md` não nomeia o destino único do registro** — «`M4/log/` do clone
  principal; worktree não tem, e nem memória». Agora com **duas** provas medidas por trás.
- **⚠️ `reversibilidade` não existe no formato de decisão** — 0 ocorrências em 754 linhas.
- **⚠️ A contradição da contagem da suíte**, acima.
- **⏳ O seletor de cofres do Obsidian** ainda lista `m4-repo` e `Downloads/M4`.
