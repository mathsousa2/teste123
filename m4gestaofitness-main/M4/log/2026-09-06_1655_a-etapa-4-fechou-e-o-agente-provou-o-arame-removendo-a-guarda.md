---
data: 2026-09-06T16:55:00Z
titulo: A Etapa 4 fechou — e o agente provou o arame removendo a guarda de propósito
estado: FASE 1 PRONTA E REVISADA · primeiro trabalho de código sob o §0 · base de testes corrigida
---

- ⭐ **O primeiro trabalho de verdade sob a regra nova (§0: «o Claude Code escreve, a Lovable
  publica») saiu certo.** Três arquivos, `883 = 876 + 7`, `tsc` e `build` exit 0, nada commitado
  antes da revisão.
- **O que entrou:** quando a extração falha, a marca do Legal deixa de dizer «Lido, ainda não
  conferido» e passa a dizer **«Lido, sem os campos»**, com a frase escolhida pelo Gustavo:
  *«Li o documento, mas não consegui preencher os campos. Não precisa reenviar — quem cuida disso
  já foi avisado. Se a ficha mostrar valores, são de uma leitura anterior.»*

#### ⭐⭐ O que o agente fez que ninguém pediu, e vale virar hábito

- 🔴 **Ele removeu a guarda de propósito para provar que o teste novo pega a regressão**, rodou, e
  colou a falha:
  ```
  FAIL  marcaLegal > a extração falhou > nem um veredito que conciliaria arranca a conciliação daqui
  AssertionError: expected 'Conciliado com o documento' to be 'Lido, sem os campos'
  ```
  Depois restaurou de uma cópia, conferiu com `diff` que o arquivo voltou idêntico, e **reconfirmou
  883 no estado restaurado, não antes dele.**
- ⭐ **Isto é o oposto de «o teste passou».** Teste verde só diz que o código de hoje não o
  contraria; **arame só vale quando se prova que ele tropeça.** Entra como método.

#### O buraco que o Gustavo pegou no diff, e que era do prompt

- ⚠️ **O prompt mandava trocar título e frase «antes de `gritaPorLeitura`» e parava aí.** Mas em
  `conferido` com veredito a função **continua depois do `m`** e reescreve título e frase em
  **quatro dos cinco** ramos de conciliação. A troca era engolida em silêncio.
- 🔴 **O pior ramo é o 5:** diria *«Conciliado com o documento · O cadastro bate com o papel»* sobre
  um veredito calculado a partir de campos de uma leitura anterior — **afirmação mais forte e mais
  falsa que o «Lido» que estávamos consertando.**
- ✅ Corrigido com duas linhas, logo depois do `return m` do conferido-sem-veredito:
  `if (extracaoFalhou) return m;`
- ⚠️ **Por que os testes não pegaram sozinhos:** o teste do `conferido` montava o estado **sem
  veredito**, então caía no retorno antecipado. O caminho perigoso não era exercitado. O teste novo
  monta `confere: 4, diverge: 0, comparaveis: 4, semRegime: false` — o veredito que conciliaria.
- ⭐ **A lição: escopo de prompt que diz «até aqui» não descreve o que acontece DEPOIS dali.** Ler a
  função até o `return` que interessa não basta; tem de ler até o fim.

#### 🔴 A base de testes estava errada no `CLAUDE.md`

- **O §1 diz «75 arquivos, 873 testes». Medido hoje: a base era 876**, e depois desta leva são
  **883**.
- ⭐ **Quem pegou foi o agente**, ao notar que o `HEAD` mudou no meio da sessão (`9fd42fe5` →
  `3a8a6a3e`), ir conferir qual commit era, e provar que ele tocou só
  `.claude/skills/design-m4/SKILL.md` — **nada de `src/`** — e que as edições em curso não tinham
  sido arrastadas.
- ⭐ **É a regra do §6 obedecida em vez de virar incidente**, pela primeira vez. Em 05/09 o mesmo
  cenário custou um commit com edição de outra sessão dentro.
- ⏳ **Levar 883 ao §1 do `CLAUDE.md`, com carimbo de hoje.**

#### Duas decisões de texto, e por que são o que são

- **A frase saiu de três opções, e a escolhida é a única que diz «não precisa reenviar».** Sem
  isso, a reação natural é subir o contrato de novo — e o banco recusa por duplicidade no `sha`,
  entregando uma segunda mensagem confusa em cima da primeira.
- ⚠️ **«Extração» foi cortada do vocabulário por observação do Gustavo:** *«é meio técnico, como uma
  pessoa leiga entende?»*. Medido: a palavra aparece **uma vez** em todo o `src`, e é rótulo interno
  (`"carimbo de extração"`). ⭐ **O vocabulário da frase veio de medir o que o app já diz** —
  `ficha`, `campos`, `documento`, e a primeira pessoa de *«Não consegui gerar o PDF do plano»* — não
  de escolha estética.
- **A linha técnica do erro NÃO entrou na tela.** Levar «quem é admin» até o `LegalMarcaBotao`
  dobraria a Fase 1 para servir **uma** pessoa. ⭐ Ela vai para a notificação da Fase 2, que é onde
  só o admin já está.

#### Efeito colateral consciente, dito pelo agente e não escondido

- Com `return m` cru (e não `comAviso`), numa cadeia `conferido` com `extracaoStatus: "erro"` **e**
  `faixasAviso` preenchido, **o aviso de faixas não aparece no balão**. É coerente — aquele aviso
  também deriva da leitura velha — e é o que o código pedia literalmente. ⭐ **Fica registrado
  porque o diff não anuncia isso sozinho.**

#### Fica aberto

- ⏳ **O mesmo defeito existe em mais duas telas.** `contratos.functions.ts` monta estado em outros
  dois lugares — a lista de cadeias (~407) e a ficha (~960). Não são `EstadoContrato`, são tipos
  próprios, e **os dois também mostram `status` sem saber de `extracao_status`.** Fora do escopo de
  hoje, de propósito.
- ⏳ **Fase 2 — notificações no Legal.** Desenho fechado: tabela `legal_notifications` espelhando o
  Care (caminho A, escolhido pelo Gustavo), **notificação nascendo sozinha** na falha, e um botão
  «isto está me travando» que marca urgência. O Care inteiro são ~286 linhas mais a tabela.
  ⭐ **A duplicação é dívida assumida:** não se generaliza no segundo caso, se generaliza no
  terceiro.
- ⏳ Levar **883** e o **cânone de design** (2–3 telas exemplares, escolha do Gustavo) aos
  documentos.

