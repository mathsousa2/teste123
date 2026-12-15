# M4 — Documento Bruto, Capítulo 4

**Aberto em 01/09/2026, 15h.** Continua a numeração do `M4/Documento_Bruto_Cap3.md`
(S330–S334), que por sua vez continua o `M4/Documento_Bruto.md` (S1–S329, congelado).
**A primeira seção aqui é a S335.**

⚠️ **O Capítulo 3 NÃO está cheio** — foi aberto capítulo novo por outro motivo, explicado na
**S336**: gravar no Cap3 exigiria reescrever o arquivo inteiro, e outra conversa estava
gravando nele no mesmo minuto. Capítulo novo é o único acréscimo que não passa por cima de
ninguém.

🔴 **MODELO NOVO a partir da S340 (01/09, 18h): NÃO grave mais neste arquivo.**
Cada sessão escreve o seu próprio arquivo em `M4/log/AAAA-MM-DD_HHMM_assunto.md`; este capítulo
passa a ser **gerado** a partir deles, uma vez por dia, por um processo só — o único que atribui
`S###`. **Editar este arquivo à mão é perder o que você escreveu na próxima geração.**
A convenção está em `M4/CONVENCAO_documentos.md`; a rastreabilidade, em `M4/CONSOLIDACAO_INDICE.md`.

---

### S335. [01/09] ⭐ A navegação do Degrau 3, em três formas — e o dado mostrou uma pergunta que a árvore não responde (DECISÃO: opção A; nada implementado)

48, 49 e 49b publicados: em produção, `/legal` → `/legal/contratos`, e o inventário mínimo de
telas do §6 está fechado. Começa o Degrau 3 de verdade — e, como no splash, **prototipando antes
de construir**.

#### O dado real que as três telas usam
```
Rio das Pedras   ACADEMIA        locacao  2 docs  23 pág   8 campos (1 conf) · 4 faixas (0)  → 11 pendências
Rio das Pedras   ESTACIONAMENTO  locacao  1 doc    8 pág   8 campos (6 conf) · 3 faixas (3)  →  2 pendências
Aricanduva       —
Taipas           —
```

#### As três, e o que separa elas é o número de cliques
| | forma | hoje | quando a franquia entrar |
|---|---|---|---|
| **A** | a árvore fiel: três níveis, três telas | **2 cliques** até um contrato; duas unidades vazias na primeira tela | escala sem mudar nada |
| **B** | uma tela só; unidade vira **filtro**, categoria vira **etiqueta** | **0 cliques** — tudo à vista | 3 unidades cabem; 10 viram rolagem |
| **C** | dois níveis; categoria é **cabeçalho de grupo**, não pasta | **1 clique** | o agrupador aparece sozinho, sem tela nova |

**Recomendação: a C.** A **A** cobra uma pasta para uma categoria só, e o §6.1 do padrão já diz
que *fidelidade que ignora o uso é a fidelidade errada*. A **B** é a melhor hoje e a pior daqui a
um ano. A **C** dá o clique da unidade — que é como quem entra pensa, porque contrato é um por
unidade — e faz a categoria **nascer sozinha** quando houver duas.

#### ⭐ A tensão que o dado revelou, e que o mockup aprovado não previa
Existem **13 conferências pendentes**, todas na Rio das Pedras, espalhadas por dois contratos.

> **A árvore organiza por onde o contrato mora; o trabalho do dia é organizado por o que falta
> fazer.** São duas perguntas diferentes, e **nenhuma das três opções responde a segunda** —
> na melhor delas, as 13 aparecem somadas na unidade e detalhadas só depois de abrir.

⏳ **Consequência anotada, não construída:** se conferir for mesmo o trabalho principal do módulo,
mais cedo ou mais tarde vai existir uma **quarta tela — "o que falta conferir"** —, que corta a
árvore inteira por pendência. **Não é para agora.** Está escrito para a navegação não ser
construída na esperança de responder uma pergunta que não é a dela.

#### ⭐ A escolha do Gustavo: a **A**, a árvore fiel
Contra a minha recomendação, que era a C. **A razão da A está na própria tabela:** ela é a única
que *"escala sem mudar nada"* — os três níveis já existem no dia em que a franquia entrar, e
nenhuma tela precisa nascer. O custo que eu pesei (2 cliques hoje, duas unidades vazias na
primeira tela) é o custo de **hoje**, com dois contratos; o custo da C e da B aparece depois, e
mexer em navegação com gente usando é mais caro que dois cliques.

⚠️ **O que a escolha NÃO resolve, e continua valendo:** as 13 pendências seguem a dois cliques de
distância. O bloco abaixo fica de pé.

#### Detalhe de método
O mockup é clicável de propósito: **o custo de cada opção é o número de cliques que o Gustavo vai
dar nele.** E conferi antes de mandar — abri o arquivo num Chromium aqui e percorri os três
fluxos por script: zero erro de console, e os três estados finais batem com o desenho.

#### Fica aberto
- ⏳ **O prompt da navegação**, na forma da opção A.
- ⏳ Junto do prompt: a **trava no `perfil`** (`check` ou enum), que hoje é texto livre — com duas
  categorias reais ela deixa de ser opcional (S312).
- ⏳ O Leandro aceitar (o 48 destrava); o gabarito da franquia (S312); as 13 reconferências.

---

### S336. [01/09] 🔴 Eu ressuscitei o Documento Vivo cinco minutos depois de ele ser aposentado — e enchi o Projeto de novo (ERRO MEU; corrigido)

Registro obrigatório de erro meu, e ele custou espaço de verdade.

#### O que eu fiz de errado
Esta conversa passou a madrugada inteira **sem reler o documento antes de gravar** — a regra 3 da
convenção. Eu li o `Documento_Vivo.md` uma vez, guardei uma cópia local e fui **acrescentando nela
e regravando o arquivo inteiro** a cada sessão, das S311 às S329. Funcionou por horas porque
ninguém mais mexeu no Vivo.

⚠️ **Às 15:00 a conversa paralela aposentou o `Documento_Vivo.md`** — ele saiu do Projeto e foi
congelado no Mac (S334). **Às 15:02 eu gravei a minha cópia local de volta**, e o arquivo
**renasceu**, com 1.660.778 bytes.

**Consequência medida:** a base voltou de 993.604 para **1.578.787 de 2.000.000**, e a gravação
seguinte no `Documento_Bruto.md` foi recusada — *"this write (~426.754 tokens) would exceed the
project's maximum size"*. **Eu desfiz, sem perceber, a liberação de ~587 KB que a S334 tinha
acabado de fazer.**

#### A colisão de numeração, pela terceira vez
Enquanto eu numerava a minha **S329** (o mockup da navegação) no Vivo, a conversa paralela gravava
uma **S329 diferente** no Bruto — *"Publicado — o M4 Legal com porta própria está em produção"*,
que é o registro da publicação **deste** trabalho, feito por ela. Duas S329, conteúdos diferentes.

⭐ **É exatamente o que a S334 previu ao acabar com o par:** *"duas cópias numeradas em paralelo
davam quatro pontos de gravação para duas conversas"*. Eu era um desses pontos e não sabia.

#### O que eu fiz para corrigir
1. **Li a convenção e o Capítulo 3 antes de tocar em qualquer coisa** — foi só aí que a mudança
   das 15:01 apareceu.
2. **Conferi que nada meu se perdeu:** as **S324 a S328** estão inteiras no `Documento_Bruto.md`
   (linhas 19288 a 19491), gravadas antes do congelamento. Só a minha S329 tinha ficado de fora.
3. **Apaguei o `Documento_Vivo.md` que eu havia ressuscitado**, devolvendo o espaço.
4. **A minha S329 virou a S335 aqui**, texto preservado, só o número mudou — mesma regra que a
   S332 e a S333 usaram.

#### A lição, e ela não é sobre este erro
**Eu tinha a skill do registro disponível desde o começo da sessão e não a invoquei** — fui
executando o procedimento de memória, e a memória estava desatualizada em quatro horas. A
convenção mudou duas vezes hoje; a minha cópia da regra, nenhuma.

> ⭐ **Procedimento que se executa de cabeça é procedimento congelado no dia em que você o
> aprendeu.** Quando existe um lugar canônico para a regra — a skill, a instrução do Projeto —,
> ler custa uma chamada e evita desfazer o trabalho de outra pessoa.

#### ⭐ Por que este registro abriu o Capítulo 4, e não foi para o 3
O `Cap3` **não está cheio** — tem ~30 KB. Abri o Capítulo 4 por dois motivos independentes, e o
segundo é o que decide:

1. **Gravar no Cap3 exigiria eu redigitar o texto da outra conversa.** O `project_write` substitui
   o documento inteiro; não existe "acrescentar". Como o Cap3 é pequeno, ele volta na resposta como
   texto, e reproduzi-lo é transcrição à mão — o que o §7.1 do padrão proíbe (*copiar da fonte,
   nunca digitar*). Ali estão medições que não se refazem: os **R$ 744.359,55** da Wellhub, os
   **124 caminhos** do Swagger. Um caractere errado e o número mente.
2. ⭐ **A outra conversa ainda está gravando lá.** Reescrever o arquivo inteiro a partir de uma
   leitura de agora é **exatamente o gesto que produziu as duas colisões** (S332, S334). Capítulo
   novo é o único append que não passa por cima de ninguém.

> ⚠️ **A causa raiz, que nenhuma das duas colisões nomeou:** *a única primitiva de escrita é
> substituir o arquivo inteiro.* Enquanto for assim, **toda gravação é uma corrida** — a releitura
> imediata reduz a janela para segundos, mas não a fecha. Capítulo por conversa ativa é contorno,
> não solução; a solução seria um arquivo por sessão, ou um append de verdade.

#### ⚠️ Fica aberto para o Gustavo, e é rápido
**A instrução do Projeto ainda manda ler e gravar o `M4/Documento_Vivo.md` e "repetir o mesmo
texto no Bruto".** O arquivo não existe mais e a regra do par acabou. A S334 já apontou isso;
enquanto não for trocada, **toda conversa nova vai começar procurando um arquivo que não está lá**
— e, se ela tiver uma cópia velha, pode ressuscitá-lo como eu ressuscitei.

---

### S337. [01/09] ⭐ O prompt 50 escrito — e, lendo o código para escrevê-lo, achei o SEGUNDO guarda do Finance dentro do Legal (PROMPT ESCRITO, nada aplicado)

A opção A virou prompt. Escrever o prompt exigiu reler o arquivo que ele reescreve — e foi aí,
não numa medição, que apareceu a coisa mais importante da sessão.

#### ⚠️ Antes disso: o Gustavo perguntou se a navegação já não estava decidida. Estava.
> **"uma duvida, isso ja nao tinhamos definido por um mockup qual nos baseamos no care tambem?"**

**Estava, e a pergunta é a correção.** O protótipo do Legal de **31/08** — o que o §6.1 do
`PADRAO_abrir_um_modulo.md` descreve como *"o que copiar do Care, e o que não"* — já tinha os
**três níveis: unidade → pastas de categoria → contratos**, e foi aprovado. O `Documento_Bruto`
registra isso duas vezes, como pendência: *"Degrau 3 — as telas, a partir do **mockup aprovado**
(unidade → pastas de categoria → contratos)"*.

**Quem reabriu fui eu, na S301**, ao ver o dado de hoje: uma unidade, um perfil, dois contratos —
*"três cliques para chegar em dois documentos, com uma pasta só e duas unidades vazias"*. Daí
saíram as três formas da S335, a minha recomendação da C, e a escolha dele: **a A, que é o mockup
de 31/08**.

> ⭐ **A lição, e ela é minha:** *o desenho de 31/08 foi feito para o dado de daqui a um ano; eu o
> reabri com o dado de hoje.* "Hoje há pouco dado" **não é informação nova** — é a condição inicial
> conhecida quando o desenho foi aprovado. Reabrir decisão fechada exige fato novo, e eu não tinha
> um; tinha o mesmo fato, olhado de novo.

**O que a volta rendeu, e não é nada:** as três formas lado a lado tornaram explícito *por que* a A
ganha (ela escala sem tela nova), o mockup clicável mediu o custo em cliques, e o dado revelou a
tensão das 13 pendências que a árvore não responde. **Mas o destino era o ponto de partida** — e a
pergunta dele foi o que fez isso ficar escrito.

#### 🔴 O achado: `/legal/contratos` ainda pergunta o papel do Finance

```ts
// src/routes/_authenticated/legal/contratos.tsx — como está hoje, em produção
beforeLoad: ({ context }) => {
  const role = (context as { profile?: { role?: string } }).profile?.role;
  if (role !== "admin") throw redirect({ to: "/finance/cadastros" });
},
```

`role` aí é o papel **global** do app (`user_roles`), não o crachá do `legal_user_roles`. Li o
banco: o **Leandro tem `user_roles.role = 'socio_investidor'`** — foi convidado como **Diretor do
M4 Legal**, mas no app inteiro ele é sócio-investidor.

A cadeia, linha por linha, no minuto em que ele aceitar:

```
/legal  →  /legal/contratos
  _authenticated        não é Finance  → passa          (prompt 48)
  _authenticated/legal  tem crachá     → passa          (prompt 49)
  /legal/contratos      role ≠ admin   → /finance/cadastros
  _authenticated        agora É Finance, socio_investidor não pode cadastros
                                       → /finance/portal
```

> ⭐ **O Diretor do jurídico cairia no portal do investidor do financeiro.**

#### ⚠️ Correção de uma afirmação minha, repetida três vezes
As S327, S328 e S335 fecham todas com *"o Leandro aceitar (**o 48 destrava**)"*. **Não destravava.**
O 48 tirou uma das duas portas; a outra está uma camada abaixo, no arquivo que eu não tinha aberto
porque ele "já funcionava para mim" — e funciona, porque eu sou `admin`.

> ⭐ **A lição: guarda que só é exercido pela conta do dono nunca é testado.** Eu abri
> `/legal/contratos` dezenas de vezes esta noite e passei em todas — o `role !== "admin"` era
> invisível para mim por construção. O primeiro usuário de verdade seria o teste.

⚠️ **Isto é leitura de código e de banco, não medição.** Não tenho sessão do Leandro; as três
linhas são determinísticas e estão citadas acima, mas nada disso foi visto numa tela.

**A correção no prompt 50 é apagar o `beforeLoad` inteiro**, sem pôr nada no lugar — é a postura
que `/legal/usuarios` já tem, e a defesa do dado continua sendo a RLS
(`legal_contratos_ler` = `legal_pode_unidade(auth.uid(), unit_id)`, conferida na fonte).

#### A forma do prompt 50: três níveis, e nenhuma rota nova
| endereço | nível |
|---|---|
| `/legal/contratos` | 1 — Unidades |
| `/legal/contratos?unidade=rdp` | 2 — Categorias |
| `/legal/contratos?unidade=rdp&categoria=locacao` | 3 — Contratos |

⭐ **Search param em vez de `/legal/contratos/$unitId`**, por duas razões: `$contratoId` já ocupa
aquele lugar (seria o mesmo padrão de rota duas vezes), e **o botão voltar do navegador anda a
árvore de graça** — coisa que o mockup não fazia.

Seis arquivos: a migration (três), `upload.ts` (o vocabulário), `contratos.functions.ts` (só o
`listContratos`) e a rota. **Nenhuma rota nova, logo o `routeTree.gen.ts` não deve aparecer** — e o
prompt pede que, se aparecer, o agente diga por quê.

#### A trava no `perfil`, medida antes de escrever
`legal_contratos.perfil` é `text not null default 'locacao'` e a tabela tem **quatro** constraints,
**nenhuma** olhando o `perfil`. As duas linhas existentes são as duas `locacao`, então o
`check (perfil in ('locacao','franquia'))` valida sem reescrever nada. Vira a **migration 0008**;
o journal hoje termina em `idx: 7`.

> A trava deixou de ser opcional **hoje**: a partir do 50 o `perfil` é *pasta na tela*. Texto livre
> numa coluna é dado feio; texto livre virando pasta é **categoria fantasma na tela de alguém**.

#### ⚠️ Erro meu, achado escrevendo o prompt: a etiqueta "conferido" do mockup mentia
No mockup, `pendências === 0` desenhava uma etiqueta verde **«conferido»**. Está errado, e o dado
de hoje escondia o erro porque as duas cadeias já foram lidas.

**Uma cadeia recém-enviada, ainda na fila, tem zero campos e zero faixas — logo zero pendências —
e diria «conferido» sem ninguém ter conferido nada.** No prompt 50 a regra virou: `n > 0` mostra
«n por conferir», `null` mostra «não sei», e **`0` não mostra nada** — quem diz em que pé está a
leitura é a coluna Status, que já existe.

> ⭐ **Contagem zero não é resposta afirmativa.** "Nada pendente" e "nada para pendenciar" são
> estados diferentes, e o mockup só tinha dados do primeiro.

#### O número novo, e a regra do "não sei"
`listContratos` passa a devolver `pendencias: number | null` — campos e faixas com
`conferido_em is null`, em **duas consultas para a tela inteira**, nunca uma por linha.
⚠️ **Se qualquer uma das duas falhar, o número é `null` para todos**, não só para a metade que
falhou: meia contagem é contagem errada, e contagem errada é pior que "não sei". Mesma regra do
`temDevolucaoAberta` que já mora no arquivo.

Medido agora, para conferir depois: **13** pendências, **11** na ACADEMIA (7 campos + 4 faixas) e
**2** no ESTACIONAMENTO (2 campos + 0 faixas).

#### ⏳ A categoria Franquia nasce vazia de propósito
Nenhuma tela cria contrato com `perfil = 'franquia'`: o único caminho de entrada é o
`ImportarContratoPanel`, que grava `perfil: "locacao"` literal, a partir do cadastro de locação do
Finance. A linha morta **"Franquia — nenhum ainda"** no nível 2 é a forma honesta de dizer isso na
tela. **Falta a porta de entrada da franquia** — é o que o gabarito da S312 destrava.

#### Fica aberto
- ⏳ **O 50 rodar**, e a medição em produção — em especial o `beforeLoad` que sai.
- ⏳ O Leandro aceitar. ⚠️ **Agora com a nota certa: quem destrava é o 50, não o 48.**
- ⏳ O gabarito da franquia (S312); as 13 reconferências; a quarta tela "o que falta conferir" (S335).
- ⏳ A instrução do Projeto, que ainda aponta para o `Documento_Vivo.md` (S334, S336).

---

### S338. [01/09] ⭐ Entrar no M4 Legal deixa de pedir a unidade e cai no consolidado — e o consolidado precisa de uma função que não existe (MOCKUP PUBLICADO, nada implementado)

Pedido do Gustavo, com as palavras dele:

> **"ao invés de ao entrar voce ir em escolher a unidade, voce cai em consolidado e essa é sua tela
> com as unidades que voce tem acesso que o admin definiu para voce. MAS MANTENDO A IDENTIDADE/
> ESTRUTURAL do design QUE NOS BASEAMOS NO CARE."**

Mockup clicável: **`Consolidado do M4 Legal`** — `https://claude.ai/code/artifact/08235dd6-302d-4b4d-942e-54315c88a39f`.
Tokens, componentes e CSS **copiados do protótipo de 31/08** (`5c462cbc`), que copiou o M4 Care
medido no código. **Nenhuma identidade nova.** A única mudança de desenho é a tela de entrada.

#### O que muda, em cinco linhas
| | 31/08 — aprovado | agora |
|---|---|---|
| ao entrar | «Escolha a unidade», marca centrada, **sem barra** | **consolidado**, já dentro do módulo, com barra e menu |
| a barra | só depois de escolher a unidade | sempre; no consolidado o lugar da unidade diz **«Todas as unidades»** |
| faixa de resumo | só na tela da unidade | na unidade **e** no consolidado, somando as unidades do crachá |
| trocar de unidade | voltar ao seletor | seção **Unidade** no menu, com «Todas as unidades» como primeira opção |
| categorias | Locação · Fornecedor · Trabalhista | **Locação · Franquia** |

⭐ **A troca de unidade no menu fecha de graça uma pendência do pedido de 31/08** — *"clicar no topo
e ter as opções próprias para o legal, com troca de unidade"* —, que nunca tinha sido construída.

#### 🔴 A descoberta técnica: "suas unidades" não sai de lugar nenhum hoje
A tela promete listar **as unidades a que o crachá dá acesso**. Esse conjunto não é derivável do que
o app já sabe:

- `legal_pode_unidade(uid, unit)` é um **predicado por unidade**, não uma lista. `admin`, `diretor`,
  `gerente_geral` e `advogado` passam **por papel** (`unit_id` nulo); `gerente` é preso a uma
  unidade; `socio_investidor` depende de `user_units`.
- A lista **não pode vir dos contratos** — unidade sem contrato sumiria da tela.
- E **não pode vir do `listUnits` do Finance**: um gerente preso à Rio das Pedras veria «Aricanduva
  — sem contrato guardado».

> ⭐ **«Sem contrato» e «sem acesso» não são a mesma coisa** — e o `listUnits` faz uma parecer a
> outra. É a mesma família de erro do «rota inexistente ≠ recurso inexistente» (S320) e do
> «não sei ≠ não há» que já governa `temDevolucaoAberta`.

⏳ **Consequência:** o consolidado exige uma função nova — algo como `legal_minhas_unidades()`,
`security definer`, devolvendo os `unit_id` em que `legal_pode_unidade` é verdadeiro para
`auth.uid()`. **Não existe.** Sem ela a tela não pode ser construída como desenhada.

#### O interruptor do mockup é o crachá, não o leiaute
Três estados, porque é exatamente o que o pedido diz («as unidades que o admin definiu para você»):
**Diretor** (3 unidades) · **Gerente · Rio das Pedras** (1) · **Gerente · Taipas** (1, vazia).
Os rótulos são de **papel, não de pessoa** — não inventei ninguém.

⚠️ **O custo que o mockup expõe:** com **uma** unidade, o consolidado repete os mesmos números duas
vezes na mesma tela e vira uma parada a mais. Um segundo interruptor testa a alternativa —
`/legal` ir direto para a unidade quando há só uma. **Não decidido.**

#### ⚠️ Erro meu, o terceiro da noite, e a mesma causa raiz
O mockup da navegação de ontem pintou **«13 por conferir» de âmbar**, e o **prompt 50 §6.5 mandou
usar âmbar** («etiqueta âmbar», duas vezes). O protótipo de 31/08 já tinha a regra escrita, num
comentário de CSS:

> *"NADA de âmbar dentro do módulo: `#f0a830` é o acento do CARE, e amarelo aqui empresta a
> identidade do vizinho. Contagem pendente é neutra — âmbar fica reservado ao badge que grita."*

É a regra do §6.2.1 (*cor emprestada confunde*) aplicada, e eu a violei sem saber que existia.

> ⭐ **A causa é a mesma das duas correções anteriores desta madrugada:** eu trabalhei a partir do
> meu material recente em vez de reler o material aprovado. Reabri a navegação decidida (S337),
> declarei o §6 fechado sem a seleção de unidade (S337), e agora pintei de âmbar o que o protótipo
> proíbe. **Três erros, uma causa: memória no lugar de leitura.**

#### Os números, medidos no banco antes de desenhar
```
Rio das Pedras  ACADEMIA        R$ 38.000  2 docs  23 pág   11 pendências de 12
Rio das Pedras  ESTACIONAMENTO  R$ 12.000  1 doc    8 pág    2 pendências de 11
                        soma    R$ 50.000  3 docs  31 pág   13 pendências de 23
Aricanduva · Taipas — nada
```
⚠️ O consolidado de **três** unidades dá o mesmo número do consolidado de **uma**, porque só a Rio
das Pedras tem contrato. A tela diz isso na cara: *"2 contratos em 1 unidade"*.

#### Método
Conferi antes de publicar: abri num Chromium aqui e percorri **nove estados** por script — três
telas, três crachás, o menu aberto e os dois lados do interruptor. Todos os textos e números
batem com o desenho; o único erro de console é a fonte do Google não carregar **neste contêiner**,
que não tem rede para lá. E olhei duas capturas de tela — não só o texto.

#### Fica aberto
- ⏳ **O prompt 50 precisa ser reescrito** em cima disto: a árvore vira consolidado → unidade →
  categoria → contratos, `MODULES.legal.home` passa a ser `/legal`, e a etiqueta volta a ser neutra.
- ⏳ **A decisão do atalho de uma unidade** (parar no consolidado ou pular).
- ⏳ ⭐ **`legal_minhas_unidades()`** — sem ela o consolidado não tem como listar as unidades certas.
- ⏳ O guarda do Finance em `/legal/contratos` (S337) segue em produção; o Leandro segue travado.
- ⏳ O gabarito da franquia (S312); as 13 reconferências; a instrução do Projeto (S334, S336).

---

### S339. [01/09] ⭐ O acesso do M4 Legal vira conjunto de unidades, como no Care — e o 51 abriu um buraco que o 51b fechou (50, 51 e 51b APLICADOS e CONFERIDOS, não publicados)

#### A pergunta do Gustavo que resolveu o bloqueio da S338
A S338 tinha parado num "🔴 não dá para construir": o consolidado promete listar *as unidades do
seu crachá*, e esse conjunto não saía de lugar nenhum. Ele respondeu com um fato:

> **"No care vamos clicando para selecionar onde a pessoa vai ter acesso ao convidar o usuario e
> isso tudo ja entra até no template do email."**

**Medido, e ele está certo:** `care_invites.unit_ids` é **array**; `care_user_roles` guarda uma
linha por (usuário, papel, unidade, área); e o construtor de e-mail compartilhado já recebe
`scopeLabel` pronto (*"Aricanduva, Penha"*) com um `scopeAll` que omite o trecho.

**O M4 Legal copiou a estrutura do Care e não copiou este modelo.** `legal_invites.unit_id` era
**um** `text`, e a regra estava escrita na mensagem de erro do próprio app:
*"Só o gerente de unidade é preso a uma unidade — os demais papéis enxergam todas."*

⚠️ **Uma medição que mudou o peso da conversa:** nos **20** convites do Care, **ninguém nunca marcou
duas unidades** — 12 aceitos com exatamente uma, 2 com nenhuma, 5 cancelados com uma, 1 com nenhuma.
O array existe, o clique existe, e o hábito é "uma ou todas".

#### ⭐ A decisão do Gustavo: **A**
Escolheu o modelo do Care — **o convite marca as unidades, para qualquer papel** —, com a exceção
que eu recomendei junto: **o `admin` do Legal continua global por papel** (`unit_id` nulo). A razão
não é nova: é a mesma pela qual `care_is_admin_or_gg` mantém o admin do aplicativo no topo —
impedir que alguém fique trancado do lado de fora quando a tabela de papéis está vazia. O
`legal_admin_global` (o admin do M4 Finance) segue como rede de segurança.

> **Para contrato, explícito é melhor que herdado.** Unidade nova não deveria aparecer para todo
> mundo sozinha — e o custo disso é real e aceito: quando abrir a quarta unidade, cada crachá
> precisa ser editado.

#### O que foi ao ar em pré-visualização, em três prompts pequenos

**50 — `17618eaf` «Removeu o guard do M4 Legal». Um arquivo.** Saiu o `beforeLoad` de
`/legal/contratos` (S337) e o `redirect` do import. **Cinco linhas apagadas, zero escritas**, o
corpo da tela intocado.
⚠️ **O que eu NÃO medi, e disse:** que a tabela ainda desenha os 2 contratos com os botões da linha
expandida. Isso precisa de sessão, e eu não entro na conta de ninguém. **Item em branco com a razão
escrita vale mais que um ✅ de fé.**

**51 — `66230cd8` «Adicionou restrições de acesso». Quatro arquivos**, migration `0008`. O SQL veio
verbatim. Conferido no banco, não no relatório:

| | |
|---|---|
| `legal_invites_unidades_ck` | `admin = 0 unidades; outros ≥ 1` |
| `legal_user_roles_unit_ck` | **sem nenhuma menção a `gerente`** |
| convite do Leandro | `diretor` · `unit_ids = {ari, rdp, tai}` — a retrocarga preservou o significado |
| `legal_minhas_unidades()` | existe, com `grant` para `authenticated` |
| 21 policies | `23f0579add3738e6183b05c91d60b871` intacto |
| 13 `legal_worker_*` | `ce6be47052259f7064adb715cb5edbd7` intacto |

⭐ **`legal_minhas_unidades()` reusa o predicado em vez de repetir a regra** — ela pergunta
`legal_pode_unidade(auth.uid(), u.id)` unidade por unidade. Não existe segunda cópia da regra para
divergir amanhã.

⚠️ **Um alarme falso que eu quase levantei:** o `0008_snapshot.json` vem quase vazio
(`"tables": {}`). Fui ler o `0007_snapshot.json` **antes** de reclamar: é igualmente vazio e o
`prevId` encadeia. **É o padrão do projeto** — as migrations aqui são SQL à mão. Terceira vez na
madrugada que procurar o segundo sinal evitou uma acusação errada.

#### 🔴 O buraco que o 51 abriu, e que era meu

```sql
-- como estava depois do 51
create or replace function public.legal_pode_conferir(_uid uuid, _unit text) ...
  select _unit is not null and public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid, array['admin','diretor','gerente_geral','advogado']...)
  )
```

⭐ **Ela recebe `_unit` e a única coisa que faz com ele é testar se não é nulo.** `legal_tem_papel`
não olha unidade nenhuma.

> **Antes do 51 isso era inofensivo**, porque diretor, gerente geral e advogado enxergavam mesmo
> todas as unidades. **O 51 mudou isso e não mudou esta função.** Um advogado com crachá só da
> Taipas poderia **conferir um campo** e **devolver um documento** do Rio das Pedras — unidade que
> o `legal_pode_unidade` já dizia que ele não pode ler.

**E não é função esquecida num canto — é o portão de cinco coisas**, medido: a policy
`legal_devolucoes_devolver` e as quatro RPCs `legal_conferir_campo`, `legal_desfazer_campo`,
`legal_conferir_faixa`, `legal_desfazer_faixa`.

**Como apareceu, e a técnica vale mais que o achado:** contei quantas vezes cada função cita
`_unit`.

```
legal_pode_unidade    3   (assinatura · teste de nulo · comparação)
legal_pode_escrever   3
legal_pode_conferir   2   ← falta justamente a comparação
```

> ⭐ **Função que recebe um parâmetro e não o usa é uma pergunta que ninguém faz.** A contagem
> transforma isso num número — e o mesmo número serve de aceite depois. Das três funções `legal_*`
> que recebem `_unit`, ela era a única com 2.

**51b — `56790a2e` «Corrigiu legal_pode_conferir». Três arquivos**, migration `0009`, **sem
`types.ts`** (a assinatura não mudou). Refeita a contagem: **3 · 3 · 3**. Os quatro papéis são os
mesmos de antes; o `gerente` segue de fora, que é decisão — quem sobe o documento não é quem confere.

#### A ordem combinada
| | | estado |
|---|---|---|
| **50** | tira o guarda do Finance de `/legal/contratos` | ✅ conferido |
| **51** | o acesso por conjunto de unidades, no banco | ✅ conferido |
| **51b** | `legal_pode_conferir` passa a olhar a unidade | ✅ conferido |
| **52** | o convite: seletor de unidades, e-mail em lista | ⏳ escrito, com o Gustavo |
| 52b | apagar a coluna `unit_id` morta | ⏳ |
| **53** | a navegação: consolidado → unidade → categoria → contratos | ⏳ |

⚠️ **`prompt_50_navegacao_do_legal.md` está aposentado** — a navegação volta como 53, já em cima do
consolidado da S338.

#### O que muda de comportamento, e foi dito antes de aplicar
- **`diretor`, `gerente_geral` e `advogado` deixam de enxergar todas as unidades por papel.**
- **`socio_investidor` para de depender do `user_units`** (a tabela do Finance) no Legal.
- ⚠️ **Entre o 51 e o 52, convidar alguém falha** com o `legal_invites_unidades_ck` — o app ainda
  não escreve `unit_ids`. **Declarado no prompt como esperado e barulhento**, com a ordem explícita
  de **não inventar contorno** (nem trigger, nem default). Reenviar e cancelar seguem funcionando.
- **O convite pendente do Leandro sobrevive com o mesmo significado** e não precisa ser reenviado.

#### ⭐ O detalhe de método que valeu a noite
Três prompts pequenos e independentes, cada um com aceite que se refaz por consulta, em vez de um
prompt grande. **O 51b só existiu porque o aceite do 51 me obrigou a reler o banco em volta** — o
buraco não estava no que o 51 mudou, estava no que ele deixou de mudar.

#### Fica aberto
- ⏳ **52**, **52b** e **53**.
- ⏳ O Leandro aceitar — agora sem porta nenhuma travando, e virando **três** linhas de crachá.
- ⏳ ⚠️ **Ninguém ainda entrou no Legal por uma conta que não a do dono.** Todos os guardas desta
  noite continuam conferidos por leitura, não exercidos por gente.
- ⏳ O gabarito da franquia (S312); as 13 reconferências; a instrução do Projeto (S334, S336).

---

### S340. [01/09] ⭐ O registro deixa de ter escritor compartilhado — cada sessão escreve o seu arquivo, o consolidado passa a ser gerado (DECISÃO, aplicado)

> _Primeira seção gerada pelo modelo novo, a partir de `M4/log/2026-09-01_1810_registro-sem-escritor-compartilhado.md`. Ver `M4/CONSOLIDACAO_INDICE.md`._

Decisão do Gustavo depois de o registro falhar cinco vezes em 24 horas: *"por que isso está dando tanto problema? quero uma solução completa e que não venha mais a falhar"*. **Este arquivo é o primeiro escrito no modelo novo**, e a seção que você está lendo foi gerada a partir dele.

#### O diagnóstico: não era falta de regra, era modelo errado
- ⭐ **Em 24 horas a convenção foi revisada cinco vezes, sempre DEPOIS de um acidente.** Isso não é convenção evoluindo — é o sinal de que o desenho pede troca, não emenda. Cada regra que eu acrescentei (reler antes de gravar, renumerar na colisão, conferir depois) era mitigação vendida como solução.
- 🔴 **Causa raiz 1 — armazenamento sem append e sem trava, com vários escritores.** Três fatos, e todos os acidentes saem deles: `project_write` **substitui o arquivo inteiro**; **várias conversas escrevem ao mesmo tempo**; e **quem escreve escolhe a chave** (o número da seção) a partir de uma leitura que já envelheceu. Daí saíram, sem exceção: a **S300 apagada** (S304), as **duas S329** (S332), a **ressurreição do Documento Vivo** (S336) e os **capítulos abertos só para desviar de colisão** (S336). ⚠️ **Reler-antes-de-gravar reduz a janela para segundos — não a fecha.**
- 🔴 **Causa raiz 2 — o ponteiro de "onde escrever" era mantido à mão em três lugares**: instrução do Projeto, skill e convenção, cada um com o nome do capítulo escrito dentro. Mudou a estrutura, tinha que atualizar os três. ⚠️ **Erro meu registrado:** eu cravei `Documento_Bruto_Cap3.md` no texto da instrução; quando o Cap4 nasceu, a instrução passou a apontar para o capítulo errado — em menos de trinta minutos.
- ⚠️ **Demonstração ao vivo, hoje:** ao preparar esta consolidação eu li o Cap4 terminando na **S338**; quando fui gravar, já era **S339**. A janela de corrida existe mesmo em minutos de conversa.

#### ⭐ O que estava certo desde o começo e foi jogado fora
Os **~110 documentos datados de agosto** — um por sessão — **nunca perderam nada**: nenhuma colisão, nenhuma sobrescrita, nenhum número disputado. O defeito deles era **outro**: perdiam a linha do tempo, e ninguém lê 110 arquivos para saber onde o projeto está.

> **O erro foi concluir que o documento consolidado deveria ser *também* o lugar onde todo mundo escreve.** São dois problemas diferentes — escrever sem colidir, e ler em ordem — e a gente colou os dois num arquivo só. A S334 (tirar o Vivo) atacou o sintoma certo pelo motivo errado: o problema não era haver duas cópias, era haver escritores concorrentes.

#### O modelo novo, em uma frase
**Cada sessão escreve o seu próprio arquivo em `M4/log/AAAA-MM-DD_HHMM_assunto.md` e não toca em mais nada. O capítulo consolidado é GERADO a partir desses arquivos, uma vez por dia, por um processo só, que é o único que atribui `S###`.**

- **Escrita sem coordenação:** não há recurso compartilhado, logo **colisão deixa de ser possível** — não é mitigada, é eliminada.
- **Número atribuído na geração**, em ordem cronológica, de uma vez. Ninguém disputa número porque ninguém escolhe número.
- ⭐ **O consolidado vira DERIVADO — e portanto descartável.** Se for sobrescrito, apagado ou corrompido, **regenera a partir do `log/`**. É a primeira vez que o registro tem essa propriedade.
- **O índice `M4/CONSOLIDACAO_INDICE.md`** guarda de qual arquivo saiu cada seção. É o que torna a geração **idempotente**: rodar duas vezes não duplica.

#### As três regras que sobraram — e são só três
1. **Nunca escreva em arquivo que você não criou nesta sessão.** Correção de algo já registrado é **arquivo novo**, não edição.
2. **Um arquivo por assunto.**
3. **Não numere** — o número é da consolidação.

#### O que custa, dito na frente
- ⚠️ **O consolidado não pode mais ser editado à mão** — o que for escrito lá some na próxima geração.
- **A geração consome tokens**, uma vez por dia.
- **S1–S339 ficam congeladas** com os números que têm, porque outros documentos as citam. O índice registra isso e a geração não as toca.
- Entre uma geração e outra o consolidado fica **atrás** do `log/`. ⭐ **Nada se perde — só demora a aparecer em ordem**, que é exatamente a troca que se quer.

#### O que ficou pendente do modelo antigo
- ⏳ **Os 20 builds de hoje seguem sem conferência de escopo** — `get_diff` contra a tabela de cada prompt. Medida a *forma* dos 21 prompts (19 seguem o padrão), não o resultado.
- ⚠️ **Nenhum dos 21 prompts de hoje declara caminho de arquivo de teste na tabela de escopo** — o buraco que deixou passar `legalPuro.test.ts` com +210 linhas em 31/08. Só a conversa do EVO o fecha, por proibição.
- ⚠️ **A `description` da skill `m4-prompt-e-conferencia` segue com texto de changelog** em vez de frase de gatilho. Medido hoje: **não atrapalhou** — 19 de 21 prompts seguem o padrão mesmo assim. Menos grave do que eu disse.
