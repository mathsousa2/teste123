---
data: 2026-09-14
titulo: O CLAUDE.md inteiro, como era antes do emagrecimento de 14/09/2026 (830 linhas, ~17 mil tokens)
estado: referência histórica — as regras vivem no CLAUDE.md (< 200 linhas) e em .claude/rules/; este arquivo guarda a história de cada regra
tipo: referencia
area: metodo
---

> Em 14/09/2026 o `CLAUDE.md` tinha 830 linhas e entrava inteiro em toda sessão (~17 mil tokens). A documentação
> oficial do Claude Code manda **< 200 linhas** — «arquivos maiores consomem mais contexto e reduzem a adesão».
> As regras foram destiladas; a história de cada uma (os «porquês» longos, os casos de 03–11/09) ficou aqui,
> na íntegra, e as partes por área viraram regras de caminho em `.claude/rules/` (carregam só quando se mexe
> naqueles arquivos). O bloco SQL do §7 virou `scripts/impressoes_digitais.sql`.

# M4 Gestão Fitness — como se trabalha neste repositório

Plataforma modular de gestão para academias. Módulos no ar: **M4 Finance**, **M4 Care**,
**M4 Legal**. Planejados: Human, Supply. TanStack Start + TypeScript + Tailwind v4, Postgres no
Supabase (**São Paulo**), workers em Node na Fly.io, **publicação pela Vercel**. A saída do
Lovable terminou em 08/09/2026 — construção, hospedagem e banco. Ver §0.

> Este arquivo tem **regras**, não história. O que aconteceu está em `M4/log/` — o cofre Obsidian
> dentro deste repositório (§5), um arquivo por sessão; comece pelo `M4/INDICE.md` (§10). Toda regra abaixo saiu de um defeito real — por isso cada uma
> vem com o **porquê**. Regra sem motivo é regra que alguém descarta na primeira pressa.

---

## 0. 🔴 Quem faz o quê — a Lovable saiu em 08/09/2026

**O Claude Code escreve. A Vercel publica sozinha, a partir do `main`.**

| o quê | quem |
|---|---|
| código, telas, testes, migrations | **Claude Code**, no clone do Mac, via GitHub |
| publicar em produção | 🔴 **o push no `main`** — a Vercel constrói e publica em ~1 min, sem ninguém apertar nada |
| aplicar migration no banco | **Claude Code**, pelo MCP do Supabase |

🔴 **Consequência que muda a rotina: empurrar para o `main` É publicar.** Não existe mais um passo
separado onde alguém decide. Por isso o push para o `main` só acontece quando o Gustavo pedir, no
momento — e trabalho grande vai em **ramificação, com preview da Vercel**, antes de encostar no
`main`.

⚠️ **Este arquivo já descreveu o mundo errado duas vezes, e das duas custou.** Até 06/09 dizia que
a Lovable escrevia o código: na primeira sessão com o shadcn MCP ligado, o agente listou os 471
componentes do registro e **se recusou a instalar um**, dizendo *«a instalação em si é ato do
Lovable, não daqui»* — obedecendo a este documento. **Ferramenta certa, instalada, parada por regra
vencida.** E até 08/09 ele dizia que a Lovable publicava, horas depois de ela já não existir no
projeto. **Regra que sobrevive à decisão que ela descrevia não é documentação: é obstáculo com
aparência de autoridade.**

🔴 **O `routeTree.gen.ts` é uma mina quando existe andaime.** O plugin do TanStack
regenera o arquivo a cada `dev`, `build` ou `test`, e ele passa a **importar as rotas
`tela-teste-*`** — que o `.gitignore` impede de existir em qualquer outro clone.
Commitado assim, ele quebra o build na Vercel com produção no ar. `.gitignore` não
alcança arquivo já rastreado, e o dev server desfaz qualquer `git checkout`.
⭐ **A regra: antes de commitar, `grep -c "tela-teste" src/routeTree.gen.ts` tem de dar
ZERO** — e o arquivo fica fora do commit enquanto houver andaime vivo.

🔴 **Uma sessão por worktree.** O clone é um só e mais de uma conversa escreve nele (§6). Cópia
isolada por sessão resolve a classe inteira do problema: a edição arrastada para o commit de outra
sessão (05/09) e o `index.lock` que a ponte não apaga (06/09).

---

## 1. A disciplina que vale mais que todas as outras: medir

🔴 **Relatório não é medição.** Nem o meu, nem o de outro agente, nem o que a tela parece
dizer. Antes de afirmar que algo entrou, funciona ou está intacto, **meça na fonte**:

| o que | a fonte de verdade |
|---|---|
| o que mudou no código | `git diff` no clone, ou `git show` do commit |
| o estado do banco | `execute_sql` do MCP do Supabase — consulta de verdade, não suposição |
| o que está na tela | ler o DOM do preview/produção **duas vezes** (§6.3), não o print nem o relatório |
| se compila | `tsc --noEmit`; se passa, `bun run test` |

⚠️ **E a árvore de trabalho NÃO é o commit.** Rodar `tsc`/`test` na pasta onde você trabalhou
esconde o que ficou de fora. Em 08/09 o `routeTree.gen.ts` estava commitado **velho** e o `tsc`
falhava em qualquer clone novo — aqui não aparecia porque todo `build` ou `test` carrega o
`vite.config.ts`, o plugin do TanStack **regenera** o arquivo, e o conserto vivia como modificação
não commitada. ⭐ **Para conferir de verdade:
`git archive <ref> | tar -x -C <pasta limpa>`, instalar do lockfile e rodar lá.**

🔴 **Leia o diff INTEIRO, não o relatório.** O agente relata o que você pediu; **os defeitos moram
no que ele NÃO menciona.** Em 04/09 um prompt entregou a lógica perfeita e trocou a moldura do
diálogo por conta própria: sem `max-h`/`overflow-y-auto` o painel não rolava, e apareciam dois X e
dois cabeçalhos. **Nada disso estava no relatório; estava no diff.**

⭐ **Três perguntas que evitam a maior parte dos erros:**
1. Depois de mexer em algo, não pergunte «esta ficou certa?» — pergunte **«quantas outras têm a
   mesma forma?»**. Conferir o que você mudou, e não a classe do que mudou, já custou três
   correções em cadeia num único dia — e em 04/09 aconteceu de novo: a linha da cadeia distinguia
   «não sei» de «não tem», **a soma logo acima não**.
2. Antes de levantar alarme, meça. **Levantar alarme pela forma da situação, sem ver o conteúdo,
   produz recuo constrangido** — aconteceu duas vezes em 03/09 (o `.env`, e três funções que se
   defendiam sozinhas).
3. 🔴 **Antes de escrever prompt, leia o arquivo INTEIRO que ele vai mexer — do repositório, não
   uma cópia.** Ler aos pedaços produziu prompt incompleto em 03/09. Ler as 640 linhas do painel
   antes do prompt pagou duas vezes em 04/09: um rollback que teria apagado dado e um texto que
   diria «Cadeia nova» numa cadeia existente. ⚠️ **E em 04/09 eu quase reescrevi ESTE arquivo por
   cima de uma cópia velha do contêiner** — a do repositório tinha 26 linhas a mais, e três regras
   do §7 teriam sumido.

🔴 **`grep` acha candidato; só a leitura do arquivo afirma defeito.** Em 05/09 listei nove lugares
com concordância errada a partir de um `grep` — e **dois não existiam**: a linha que casou era o
ramo do plural de uma guarda que estava na linha imediatamente ACIMA (`rotuloBotaoLote` em
`ficha.ts`, o `fora === 1` de `avisoDeLimites`). Anunciei os dois com número de linha, o que os fez
parecer medidos. ⚠️ **E o filtro que eu usei para tirar os falsos positivos escondeu um caso real**
— a mesma expressão tratava «documento/documentos» e **não** tratava «páginas». **`grep` casa
LINHA; código tem SENTENÇA**, e um ternário ocupa duas ou três. Entre o `grep` e a frase «isto está
errado» tem de haver a leitura do arquivo.

⭐ **E o uso do `grep` em que ele é a ferramenta CERTA: antes de mudar uma constante EXPORTADA,
greppe quem a importa — testes inclusive.** Em 05/09 o L91 tirou um nome de `SEM_CONTRAPARTE` e um
quarto teste quebrou, num arquivo que eu nem tinha aberto. Um `grep -rn "SEM_CONTRAPARTE" src` —
**uma chamada** — teria achado. ⚠️ **E o `tsc` não pega isso:** medido, os únicos arquivos que
importam essas duas listas são **`comparacao.test.ts` e `legalPuro.test.ts`** — os dois de TESTE.
**Constante que só teste importa é invisível para o compilador; quem avisa é a suíte, e só depois
de rodar.**

⚠️ **E `legalPuro.test.ts` não é «o» arquivo de teste do M4 Legal: são NOVE** (`comparacao`,
`conferenciaStatus`, `contagem`, `correcao`, `correcaoEscrita`, `correcaoPedida`, `escalonamento`,
`legalPuro`, `regime` — medido em `fee766bf`, 11/09; o `correcaoPedida` entrou em 08/09 e esta linha dizia OITO até 11/09). Ler um e concluir sobre a suíte é o mesmo erro de ler um pedaço de arquivo e concluir
sobre o arquivo.

**Suíte hoje: 92 arquivos, 1219 testes** (10/09/2026, 17h UTC — medido no commit `915122fc` com
`git archive HEAD | tar -x` em pasta limpa, `bun install --frozen-lockfile` e
`bunx vitest run --root . --dir src`; 92/92 e 1219/1219 passando).
⚠️ **O número anterior daqui — 83/1033 — estava defasado em NOVE arquivos e 186 testes**, e a
defasagem sobreviveu porque três documentos rastreados diziam três números ao mesmo tempo: este §1
dizia 83/1033, o registro `2026-09-09_2031` dizia 88/1139, e um agente relatou 92/1219 sem que
ninguém medisse. ⭐ **Contradição entre documentos não se explica: mede-se em pasta limpa.**
⚠️ **E o comando do `package.json` não serve para medir isto.** `bun run test` varre
`.claude/worktrees/` junto e devolve **163 arquivos e 5 falhas** que são de uma cópia
velha, não da árvore principal. Quem medir por ele vai caçar fantasma. O número certo
sai de `bunx vitest run --root . --dir src`. ⚠️ **O número anterior daqui — 80/997 —
estava defasado em exatamente um arquivo e dois testes**, e o defasamento só apareceu porque um
aceite cobrou a variação: a base medida em `d39c4919` era **81/999**, porque o
`papelPorLinhaUnica.test.ts` entrou em 08/09 e ninguém atualizou esta linha. ⭐ **Aceite que pede
VARIAÇÃO sobre base medida pega isso; aceite que cobra número absoluto de um documento, não.**
Se vier menor,
algum arquivo não foi coletado — investigue antes de comemorar. ⚠️ **E teste verde não prova o
que você escreveu**: confira se existe teste que toque o seu código, senão «tudo passou» só
quer dizer que você não quebrou o resto.

🔴 **Número de aceite não arredonda, e aceite com número errado é pior que aceite sem número.** Em
04/09 escrevi «espero três linhas» num `grep` que só podia devolver duas — e três prompts depois o
agente fechou um total de teste que não batia com um *«close enough to be a minor rounding
issue»*, e **explicou a diferença com um número que não mediu**. **Eu treinei o comportamento que
depois cobrei.** Quando o total não fechar, o aceite tem de dizer, explícito: *«não explique a
diferença — meça»*.

🔴 **E a régua do aceite tem de PODER dar a resposta que ela pede.** No mesmo dia mandei o agente
medir com `grep -rc "  it("` quando o total não batesse — e esse comando **nunca** pôde bater com
o `vitest`, porque **seis sítios declaram UMA linha e produzem VÁRIOS testes** — um `it.each` de
quatro casos e cinco `` it(`…`) `` dentro de laço. Medido em `b5a5ea60`: **841 linhas de
declaração** contra os **863** que o `vitest` reportava naquele commit (hoje são 873 — o par tem
carimbo de propósito). Escrever comando que não rodei produz um
número errado; **escrever comando incapaz de bater produz uma discrepância permanente, e quem a
recebe tenta explicá-la** — que é exatamente o que eu tinha cobrado do agente.

⚠️ **E este parágrafo já errou uma vez, no dia em que foi escrito:** eu tinha posto aqui «diferença
fixa de 23», cruzando uma contagem minha com um total que veio do REGISTRO, não de uma execução
minha. Medido depois, em `b5a5ea60`, o vão deu **22**. **Não é fixa.** Num arquivo de regras,
número entra medido ou não entra — nem entre parênteses.

⭐ **Então o aceite pede a VARIAÇÃO sobre uma base medida** — «era 856, acrescento 7 `it(`, espero
863» — **ou um número de UMA régua só. Nunca a coincidência entre duas réguas que contam coisas
diferentes.** Foi assim que o L90 fechou em 863 sem correção nenhuma, depois de cinco números
errados meus na mesma sessão.

### 1.1 🔴 A unidade de referência é RIO DAS PEDRAS

**Toda medição de dinheiro — EVO, extrato, DRE, conciliação — se faz em Rio das Pedras.** Não é
preferência: é a única unidade em que **os dois lados da conta existem**. Medido em 09/09/2026,
pelo `bank_account` que o EVO tem gravado:

| unidade | Santander | outro banco | dá para conferir contra o extrato? |
|---|---|---|---|
| **Rio das Pedras** | R$ 1.557.156,61 | — | ✅ **sim** |
| Aricanduva | R$ 784.486,79 | Itaú R$ 53.651,74 | ⚠️ parcial — **em migração** |
| Taipas | **zero** | Bradesco R$ 1.168.166,69 | ❌ **não** |

O Gustavo está **migrando tudo para o Santander e saindo dos outros bancos**. Enquanto isso não
termina, Aricanduva e Taipas são estados de transição — número tirado delas descreve a mudança,
não a operação.

⚠️ **Existem TRÊS conexões Santander ativas**, uma por entidade, todas sincronizando. Ter conexão
não é ter contraparte: o EVO ainda aponta os recebimentos de Taipas para o Bradesco, então não há
o que comparar mesmo com a conexão de pé. **Um lado da conta não existe.**

⭐ **Consequência para qualquer tela de auditoria: ela precisa de um estado a mais** — «esta
unidade ainda não tem contraparte bancária». Sem ele, Taipas aparece como «não conferido», que
sugere que basta alguém clicar. Não basta, e é a confusão entre «não sei» e «não tem» do §3
aparecendo numa roupa nova.

⚠️ **E o `bank_account` do dump é o que está CONFIGURADO no EVO, não onde o dinheiro está.** Se a
configuração ficar para trás da migração real, esta tabela descreve o passado. Remeça antes de
usá-la como prova.

---

## 2. Como o código se organiza

⭐ **A convenção que governa tudo:**

> **Se muda por módulo, é campo no `registry.ts` — nunca `if (modulo)` dentro do componente.**
> **Se muda por categoria, é campo na ficha da categoria — nunca `if (perfil)`.**

Isso vale inclusive para aparência: `LEGAL_AZUL`, `pageBg`, os quadrados da marca são **dado**, não
condicional espalhado. Por isso separar «lógica» de «estética» entre duas pessoas ou duas
ferramentas não é um recorte que este código sustente — as duas moram nos mesmos arquivos.

**§6.2.1 do padrão visual:** *cor emprestada confunde; destino emprestado leva embora.*

**A ficha da categoria** é `PERFIL_FICHA` em `src/lib/legal/upload.ts`: rótulo, se usa posição, se
usa tipo, o substantivo da cadeia («contrato» / «IPTU»), o `kind` do Finance, os papéis aceitos,
qual é o principal, e se a unidade normalmente tem uma só. Categoria nova entra ali, não em `if`.

**O gabarito** (`legal_gabaritos`) é outra camada, e confundi-la com a ficha é o erro fácil:

| camada | responde | onde mora |
|---|---|---|
| **ficha da categoria** | como a categoria se **comporta** | `PERFIL_FICHA`, em código |
| **gabarito** | **quais campos** existem, com que **rótulo** e em que **ordem** | `legal_gabaritos`, em dado |
| **conciliação** | com **o que** cada campo bate | `CAMPOS_COMPARADOS` e `SEM_CONTRAPARTE`, em `comparacao.ts` |

### 2.1 ⭐ Ninguém conhece campo por nome

**Nem o leitor, nem a ficha na tela.** Rótulo, ordem e a lista de campos saem de
`legal_gabaritos`; o worker recebe a ficha da categoria do banco; a tela recebe o gabarito junto
com os dados.

🔴 **Duas fontes para o mesmo dado é uma delas virando cópia — e cópia diverge.** Medido em
04/09: `CAMPO_LABEL`, em código, tinha os oito rótulos da locação e **três já não batiam** com
`legal_gabaritos` («Prazo» × «Prazo em meses», «Dia de vencimento» × «Dia do vencimento»,
«Matrícula» × «Matrícula do imóvel»). Ninguém notou, porque a tela mostrava a cópia. E a categoria
nova mostrava `TOTAL_A_PAGAR` para quem ia conferir.

⭐ **Sem gabarito, mostre o NOME DO CAMPO.** É feio, e é honesto — melhor que inventar rótulo.

### 2.2 🔴 Todo campo do gabarito precisa de contraparte DECLARADA

Em `comparacao.ts`, todo campo tem de estar **ou** em `CAMPOS_COMPARADOS` **ou** em
`SEM_CONTRAPARTE`. Cair no `return { tipo: "sem_contraparte" }` do fim é *«ninguém me ensinou este
campo»* — e a tela transforma isso em **«o cadastro do Finance não guarda esse dado»**, que é uma
afirmação, e pode ser falsa.

**Foi o que aconteceu com os onze campos do IPTU:** para três deles o cadastro guardava, e um
escondia uma divergência de dinheiro. **O arame de tropeço é o teste `todo campo do gabarito tem
contraparte declarada`** — quando a suíte quebrar nele, é porque uma categoria nova chegou e
ninguém a ensinou. Não afrouxe o teste: ensine o campo.

⭐ **E há um SEGUNDO arame sobre as mesmas listas, em `comparacao.test.ts`: a lista congelada.** O
comentário dele dizia que acrescentar um nome ali é afirmar «o Finance não guarda isto», e que isso
merece uma segunda leitura. **Em 05/09 ele disparou pela primeira vez — e para o lado que ninguém
tinha previsto: a lista ENCOLHEU.** Tirar um nome de lá é dizer **«o Finance passou a guardar
isto»**, afirmação tão grande quanto a inversa. **O congelamento vale nos dois sentidos.**

⭐ **Os dois arames são necessários e pegam coisas diferentes:** o do gabarito pega **campo
esquecido**; o congelado pega **decisão tomada sem segunda leitura**. Quando um deles quebrar num
prompt seu, **nomeie-o no prompt com o que ele tem de virar** — e mande o agente **parar e dizer**
se quebrar um que você não previu. Em 05/09 foi assim que o quarto apareceu inteiro, com arquivo,
linha e string, em vez de ser consertado em silêncio.

---

## 3. Dizer a verdade sobre o que não se sabe

🔴 **«não sei» ≠ «não há».** É o defeito que este projeto mais caça, e ele reaparece disfarçado:

- Consulta que falha **não** vira lista vazia: vira `null`, e a tela diz «não sei».
  Ler `error` e ignorá-lo é a forma mais comum do defeito. ⚠️ **`const { data } = await …` sem
  pegar o `error` é sempre suspeito.**
- **Meia contagem é contagem errada.** Se uma das partes da soma falhou, o total é `null` — não é
  o pedaço que deu certo.
- **Denominador vem do que se esperava, não do que se conseguiu.** Foi por isso que o «X de Y» da
  árvore passou a sair de `legal_gabaritos`: se saísse da leitura, um leitor que produzisse menos
  encolheria o denominador e a ausência sumiria da conta.
- **Não afirme antes de saber.** Inventário conferido pela metade não é inventário fechado.

### 3.1 🔴 E o contrário também: **«não tem» não é «não sei»**

Ausência legítima não pode apagar um total que está inteiro, nem virar uma afirmação falsa.
Encontrado **três vezes na mesma tela** em 04/09:

- a soma de valores devolvia `null` por causa de uma cadeia **sem cadastro** — que não tem valor
  mensal porque não há de onde tirar um, não porque não se sabe;
- o rótulo virava o nome da coluna do banco;
- o aviso de limites descrevia a comparação de **outra** categoria, desmentindo o placar impresso
  logo acima dele.

⭐ **Onde as duas ausências existem, a tela tem de distinguir as três situações:** o valor,
«não sei» e «não tem». `legal_contratos.extra_id` nulo é «não tem»; `extraId` preenchido com
`valorMensal` nulo é «não sei».

⭐ **E o inverso do neutro:** onde o texto pode ser neutro, neutro ganha. Em português o gênero
muda com a palavra («o contrato lido», «a notificação lida»); template por categoria carrega
concordância, e concordância errada é pior que texto genérico. ⚠️ **Mas isso vale para texto que
DESCREVE ESTADO.** Texto que **instrui** («marque o arquivo como…») ou que **descreve o que o
sistema faz** («esta comparação olha…») **precisa ser específico** — genérico ali falha no único
trabalho que tem, e errado ali desmente a própria tela. Escolha o verbo sem concordância:
«Adicionar contrato», não «Novo contrato».

---

## 4. Banco — as regras que custaram caro

### 4.1 🔴 Permissão: `public` E os papéis nomeados

Este projeto tem `ALTER DEFAULT PRIVILEGES` no schema `public` concedendo:

- **funções** → `EXECUTE` para `anon` e `authenticated`;
- **tabelas** → `arwdDxtm` (tudo) para `anon` e `authenticated`.

**Toda função e toda tabela nova nasce alcançável pelo navegador**, e a chave `anon` é pública —
vai no pacote do front.

```sql
-- SEMPRE as duas metades. `public` é um conceito; `anon` e `authenticated` são
-- papéis NOMEADOS com concessão explícita. Revogar de um não revoga do outro.
revoke execute on function public.<nome>(<tipos>) from public, anon, authenticated;
grant  execute on function public.<nome>(<tipos>) to service_role, worker_banco;
```

⚠️ **Acertei isso pela metade duas vezes em metades diferentes** (03/09): primeiro só `from public`,
depois só `from anon, authenticated`. As duas.

### 4.2 🔴 Tabela nova: RLS sempre

**Função pode se defender no corpo** (`if not has_role(auth.uid(),…) then raise 'forbidden'` — é
assim que este projeto se protege). **Tabela não tem corpo.** O único cinto é RLS, e **RLS nasce
desligado**.

```sql
alter table public.<nome> enable row level security;
-- e as policies explícitas. Sem policy de escrita = ninguém escreve pela API.
```

As **12** tabelas `legal_*` estão todas com RLS ligado (medido 04/09). Mantenha assim.

### 4.3 Migrations

- **Drizzle migration são TRÊS arquivos:** `NNNN_nome.sql`, `meta/NNNN_snapshot.json` e a entrada
  em `meta/_journal.json`. Snapshots com `"tables": {}` são legítimos neste projeto.
- ⚠️ **Outra conversa cria migrations neste mesmo projeto.** Confira o `_journal.json` na hora e
  diga que número usou. A numeração já pulou de `0019` para `0022` por isso.
- 🔴 **`CREATE OR REPLACE FUNCTION` não consegue mudar o `RETURNS TABLE`.** Acrescentar coluna
  exige `DROP` + `CREATE` — **e o `DROP` apaga a ACL**, que então tem de ser recriada (§4.1).
  ⭐ Assinatura igual (mesmos parâmetros e mesmo retorno) → `CREATE OR REPLACE` preserva a ACL;
  confira mesmo assim.
- **Migration é aplicada pelo Claude Code**, pelo `apply_migration`/`execute_sql` do MCP do
  Supabase. O `.env` local **não** tem `DATABASE_URL`, então `drizzle-kit` não roda daqui — o
  `drizzle.config.ts` lê `DB_MIGRATION_URL`, que ninguém preenche hoje.
  ⚠️ **Escrever o arquivo e aplicar no banco são atos distintos, e os dois são seus.** Até 08/09
  o aplicar era da Lovable, e confundir as duas coisas parou um agente em 06/09.
- ⚠️ **`update` de DADO também vira migration neste projeto** — as `0022`, `0024`, `0025`, `0027`
  e `0029` carregam dado. O `drizzle-kit` não gera essas sozinho (ele compara esquema), então
  **peça o arquivo explicitamente**, senão o banco reconstruído volta ao texto errado.
- 🔴 **Repositório limpo não prova livro-caixa limpo.** A ferramenta de migration da Lovable
  renomeava arquivos e, ao «limpar», restaurava o `_journal.json` **byte a byte** — deixando a
  linha em `drizzle.__drizzle_migrations` com a tag errada. Aconteceu duas vezes (07 e 08/09).
  A ferramenta saiu, mas a lição vale para qualquer caminho de aplicação:
  ⭐ **conferir DUAS coisas, não uma** — o `_journal.json` do repositório **e**
  `select id, hash, created_at from drizzle.__drizzle_migrations order by id desc limit 3`.
  Conferir só o repositório dá «idêntico ao original» e esconde a divergência.
  ⚠️ Repo e banco discordando do nome não quebra hoje — quebra no dia em que alguém reconstruir
  o banco pelas migrations. E o eixo «migrations aplicadas» do §7 deixa de bater com a contagem
  de arquivos.
- ⚠️ **`ALTER TYPE ... ADD VALUE` não deixa USAR o valor na mesma transação que o criou** — o
  Postgres recusa com «unsafe use of new value of enum type». Acrescentar um valor ao enum e
  usá-lo (num `insert`, ou no corpo de uma função que o compare) são **DUAS migrations**, não
  uma. Foi por isso que a `0033` e a `0034` de 08/09 nasceram separadas.

### 4.4 Nunca

- 🔴 **Não apagar dado do banco.** Nem para "limpar teste".
- **Mudança de banco feita direto, fora de migration, é dívida** — registre que não virou migration.

---

## 5. Onde as coisas moram

| | |
|---|---|
| produção | `https://m4gestaofitness.com.br` — 🔴 publicada por **push no `main`** (§0) |
| projeto Vercel | `m4-repo`, time `M4 Gestao Fitness`, plano Pro |
| região da função | **`gru1`** (São Paulo), do lado do banco. Nasceu em `iad1` e foi trocada em Project Settings → Functions |
| preview | `https://m4-repo-git-<ramificação>-m4-gestao-fitness.vercel.app` — ⚠️ protegido: responde **302** para quem não estiver logado na Vercel |
| banco | Supabase `mfksixaunpfmzbhfwqqq`, `sa-east-1`, organização no plano **Pro** (backup diário) |
| DNS | **Registro.br** (`a.sec.dns.br` · `c.sec.dns.br`). 🔴 `.com.br` **não sai de lá** — o NIC.br é registrador único; o que se move é o DNS |
| repositório | `medeirosmoreiragustavo/m4gestaofitness`, privado |
| cofre do registro | `m4-repo/M4/` — cofre Obsidian **dentro** do repo: o git é o histórico e o repositório privado é o backup. ⚠️ Abrir a **raiz** como cofre indexaria 3.440 arquivos `.md`; `.obsidian/` está no `.gitignore` |
| worker do OCR e da extração | `~/worker-banco` no Mac — `agenda-leitor.js`, `leitor-ocr.js`, `leitor-extrai.js` |

⚠️ **A pasta do worker NÃO tem git.** O versionamento é manual: copie para
`<arquivo>.bak-antes-<coisa>-<AAAAMMDD>` **antes** de editar. E o deploy na Fly é do Gustavo
(`cd ~/worker-banco && fly deploy -c fly.leitor.toml`).

🔴 **O lockfile é o `bun.lock`, e mais de um lockfile no repositório é defeito grave.** Havia um
`package-lock.json` de 26/06 que ninguém usava — e por causa dele **a Vercel construía produção
como projeto npm, reresolvendo tudo pelas faixas do `package.json`**. Medido em 08/09: produção
servia CSS de `tailwindcss 4.3.1` enquanto o lockfile fixa `4.2.4` e a suíte roda contra `4.2.4`.
**Produção rodava uma árvore de dependências que teste nenhum tocava.** Apagado.
⭐ **A regra que sobrou: o host escolhe o gerenciador pelo lockfile que ele acha.** Um lockfile
esquecido não é lixo inofensivo — é uma decisão de build tomada por acidente.
⚠️ E o `bun.lock` hoje **não tem host nenhum** nas URLs: o bun só grava endereço quando o registro
não é o padrão. Antes de 08/09 tinha 304 endereços do registro privado da Lovable, que davam **403
de fora** — nenhum host externo conseguia instalar.

**As 9 variáveis de ambiente na Vercel** — `Config`: `SUPABASE_URL`, `VITE_SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `META_WA_PHONE_NUMBER_ID`;
`Secret`: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CARE_WEBHOOK_SECRET`, `META_WA_TOKEN`.
⚠️ **`SITE_URL` e `PUBLIC_SITE_URL` ficam de fora de propósito** — o código já cai em
`https://m4gestaofitness.com.br`, que é o valor certo.
🔴 **`TZ` é nome RESERVADO na Vercel** e não pode ser cadastrada. O servidor dela roda em **UTC**;
na Lovable rodava em São Paulo. Por isso toda formatação de data/hora **no servidor** passa
`timeZone: "America/Sao_Paulo"` explícito — ver `hojeSaoPaulo`/`horaSaoPaulo` em
`baixaPorVencimento.ts`, e `banco.ts` e `evo.functions.ts`.
⚠️ **Variável nova só vale depois de reconstruir:** o ambiente de um deploy é fixado na criação.

---

## 6. Armadilhas medidas

- **A Vercel constrói em ~1 min.** Conferir antes disso produz relatório errado — já quase
  aconteceu três vezes.

- 🔴 **TELA FUNCIONANDO NÃO PROVA QUAL HOST.** É a armadilha que quase passou em 08/09, no dia da
  virada: o Gustavo abriu o domínio, viu o M4 inteiro com dado real e disse «funcionando» — **era
  a Lovable**. Três camadas empilhadas escondiam isso, e nenhuma dá erro:
  1. o **service worker** (`public/sw.js`) servindo os caches `m4-html-v1` / `m4-assets-v2`;
  2. o **cache de DNS do próprio Chrome**, separado do resolvedor da máquina — o `dig` já
     devolvia o IP novo e o navegador ainda ia para o velho;
  3. as **conexões HTTP/2 abertas** com o IP antigo, que o Chrome reaproveita.
  ⭐ **Quem prova é o cabeçalho `x-vercel-id`** (ou, na falta dele, o hash do asset: foi o CSS
  `styles-CHdwRuJj.css` contra `styles-Beqe5C-X.css` que denunciou). Dentro da página:
  `(await fetch(location.href, {cache:'reload'})).headers.get('x-vercel-id')`.
  ⚠️ **Limpar só o service worker não basta** — o resto exige
  `chrome://net-internals/#dns` → *Clear host cache* e `#sockets` → *Flush socket pools*, que
  **nenhuma página alcança** e a extensão não abre.
  ⭐ Ao desregistrar o worker, **não limpe `localStorage`**: é onde mora a sessão do Supabase.
  `registration.unregister()` e `caches.delete()` bastam.

- ⚠️ **Medir por outro caminho não é a mesma medição:** em 04/09 um agente rodou `compararCampo`
  num script e devolveu `{confere:2, diverge:1}`; **a tela dizia «4 de 4 conferem»**, porque o
  script não passou o `regime` gravado.
- **`resize_window` não muda o viewport de renderização**, e estreitar o `document.body` **não**
  testa as media queries `sm:` do Tailwind — elas leem o **viewport**. ⭐ Um `<iframe>` de 390 px
  tem viewport próprio de 390 px; é o único jeito de medir tela estreita de verdade.
- **Ler `innerText` com o splash por cima devolve o DOM antigo.** Um screenshot custa uma chamada e
  resolve o que cinco leituras de DOM não resolvem.
- **O shell da ponte com o Mac é Linux arm64**, e o `node_modules` é `darwin-arm64`. `tsc` atravessa
  (é JS puro); `vitest` e `vite build` **não** — binários nativos. Testes e build rodam no Mac.
- 🔴 **Pela ponte, git só de LEITURA e só com `git --no-optional-locks`.** Medido em 06/09: um
  `git status` comum cria `.git/index.lock` e **o próprio git não consegue apagá-lo**
  («Operation not permitted») — a ponte não apaga arquivo. O lock sobra e trava o terminal.
- 🔴 **Escrita — `rebase`, `revert`, `commit`, `push` — é do terminal**, pela mesma razão: se
  falhar no meio, deixa lock que a ponte não remove.
- ⚠️ **`git fetch` não funciona pela ponte:** `Host key verification failed`, a VM não tem a chave
  de host do GitHub. **Número de «atrás» lido pela ponte é sempre potencialmente velho** — em
  06/09 ele dizia 27 e eram 29.
- 🔴 **O clone do Mac é compartilhado por MAIS DE UMA conversa, e a árvore de trabalho é uma só.**
  Em 05/09, 02h02, eu tinha quatro edições no `CLAUDE.md` ainda não commitadas quando outra sessão
  commitou — e **as minhas foram junto, dentro de um commit cuja mensagem falava de outra coisa**.
  Nada se perdeu desta vez; um `git checkout` ou `git stash` do outro lado teria apagado tudo.
  ⭐ **A regra: edite e COMMITE na mesma leva, e meça o `HEAD` antes e depois.** Se ele mudou no
  meio, diga — e não reescreva história para consertar autoria.
- **`git rebase` precisa apagar arquivos**, e o shell não apaga por padrão — peça permissão de
  exclusão antes. E passe identidade com `-c user.name/-c user.email`, **nunca escrevendo no
  `.git/config`**, que é do Gustavo.
- ⚠️ **`DialogContent` não tem `max-h` nem `overflow-y-auto` por padrão, e renderiza o próprio X.**
  Diálogo que abre o painel de envio usa, sempre:
  `max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden`, com `DialogTitle` e
  `DialogDescription` em `sr-only` — senão o painel não rola até o botão de enviar, e aparecem dois
  X e dois cabeçalhos. ⚠️ **O `p-0` também é obrigatório**: o `DialogContent` traz `p-6` de fábrica
  e o painel já traz o padding dele, então sem isso a moldura dobra.
  ⭐ **São QUATRO, remedidos em `fee766bf` (11/09):** `finance/cadastros.tsx` 307 e 1747,
  `legal/contratos_.$contratoId.tsx` 830, `legal/contratos.tsx` 796. (Em `b5a5ea60` eram 307/1729, 747 e 800 —
  os arquivos cresceram, os painéis são os mesmos quatro.)
  ⚠️ **Conte pela classe certa:** `max-h-[85vh]` sozinho aparece em **treze** lugares — Sheets do
  Pátio, diálogos do Care e do Finance, e um `div` na própria ficha. Em 04/09 escrevi «espero
  quatro linhas» num `grep max-h-[85vh]` e ele devolveu seis. **Quem identifica o painel é
  `max-w-[720px]` junto com `p-0`**, não a altura.

### 6.1 🔴 O leitor: contiguidade é do DOCUMENTO, não do flag

`legal_worker_campo` confere a **REGRA 2** no banco: o trecho citado tem de existir **contíguo** na
página, normalizado por `regexp_replace(lower(...), '[^[:alnum:]]', '', 'g')`, com no mínimo 12
caracteres úteis.

🔴 **Nenhum modo de extração faz rótulo e valor saírem colados num FORMULÁRIO.** `pdftotext
-layout` cola os pares que estão lado a lado e separa os empilhados; o modo cru faz o inverso.
**Trocar o flag troca quais campos quebram** — em 04/09 consertou um e quebrou outro que passava.
⚠️ **Eu culpei o `-layout` duas vezes, primeiro elogiando e depois acusando; as duas vezes atribuí
ao flag o que é da geometria do documento.**

⭐ **Quem resolve é a INSTRUÇÃO, e ela não pode ser linguagem de prosa.** A regra 2 de
`REGRAS_DE_TODA_CATEGORIA`, em `leitor-extrai.js`, pedia *«uma frase inteira em volta do valor»* —
e formulário não tem frases. Hoje ela manda **copiar o BLOCO como ele está**, arrastando rótulos e
valores vizinhos, e **dizer na `observacao` qual posição do bloco foi usada**. Resultado medido:
de 6/11 para **11/11**, e as observações passaram a ser auditáveis sem reabrir o PDF.

⭐ **`pdftotext` só serve para PDF com texto embutido.** Os contratos de locação são digitalizações
puras — **zero caracteres em todas as 31 páginas** —, então o worker cai no tesseract sobre a mesma
imagem e o texto sai idêntico. É isso que torna uma releitura segura para as conferências já
feitas.

### 6.2 ⚠️ Releitura refaz a extração — e conferência pode se perder

Desde 04/09 (`legal_worker_concluir`), **terminar o OCR devolve a cadeia para a fila da
extração**: se o texto mudou, a ficha derivada dele está velha. Antes disso uma cadeia extraía
**uma vez na vida** e melhorar o leitor não alcançava nada já lido.

⭐ **Só é seguro por causa do bloco `igual` de 31/08** em `legal_worker_campo`, que preserva
`conferido_em`, `conferido_por` e `valor_confirmado` quando a releitura devolve **exatamente** os
mesmos sete campos. ⚠️ **Campo que voltar diferente perde a conferência** — está certo, e é preciso
avisar antes.

### 6.3 ⚠️ Medir tela pela ponte do Chrome

- 🔴 **Uma leitura de DOM sozinha não é medição. Medição é a leitura que se REPETE e não muda.** Em
  05/09 li o nível 1 uma vez logo depois de um reload: dizia «ARI · **nada guardado**» e «3
  documentos em 1 de 3 unidades». Consultei o banco e li dois arquivos inteiros atrás de um filtro
  que dropasse cadeia sem cadastro. **Não existia** — a segunda leitura, segundos depois, deu «ARI ·
  1 IPTU» e «4 em 2 de 3». A página só não tinha terminado de carregar. Vale para qualquer tela com
  dado assíncrono, não só para o splash.
- ⚠️ **`execute_javascript` da ponte roda em MUNDO ISOLADO.** Compartilha o DOM, **não** o `window`
  da página: sobrescrever `window.confirm` ali não alcança o app. A primeira tentativa de medir o
  aviso do L88 devolveu «nenhuma pergunta» e quase virou acusação contra o botão.
- ⚠️ **E ele volta ANTES de a promise resolver.** Toda medição assíncrona precisa de uma segunda
  chamada de leitura; sem ela lê-se o estado de antes.
- ⭐ **O que funciona:** injetar um `<script>` no DOM (mundo PRINCIPAL) que troca `window.confirm`
  por um captador que devolve `false` **e** `window.fetch` por uma armadilha que rejeita; o texto
  volta por um `<div>` no DOM. Guarde o original e restaure, ou recarregue a aba depois.
- ⭐ **E o CONTROLE, sem o qual a armadilha não prova nada:** antes de clicar no que importa, clique
  em algo que chame uma server fn (abrir a cadeia chama `listDocumentos`) e confira que o contador
  de rede subiu. Foi assim que o L88 foi medido nos **dois** ramos sem disparar diálogo nativo e
  **sem tocar em dado** — conferido no banco antes e depois.
- ⚠️ **Diálogo nativo em aba de segundo plano o Chrome SUPRIME**, e `confirm()` devolve `false` sem
  aparecer. Não confunda isso com «o botão não fez nada».
- ⚠️ **`document.title` não serve de canal de volta:** a listagem de abas trunca o título, e o
  `head` da rota o reescreve.
- ⭐ **Para não despejar a tela inteira na leitura:** esconda os filhos do `body` com
  `display:none` e deixe só um `<pre>` com a medição. Um reload desfaz.

---

## 7. Impressões digitais — arame de tropeço

🔴 **REMEDIDAS EM 10/09/2026, 18h UTC, contra São Paulo (`mfksixaunpfmzbhfwqqq`)** — os quinze
eixos, pela primeira vez desde o corte do banco de 08/09. Servem para detectar mudança **não
intencional**.

⭐ **QUATRO voltaram byte a byte IDÊNTICOS ao Lovable Cloud**, e é esse o serviço que o arame
presta: as 15 funções `legal_worker_*` (`75aeec13…`), as mesmas 14 sem a gabarito (`facf5817…`),
as duas portas do vault (`62607baa…`) e o livro-caixa do drizzle (`d2513e87…`). O `pg_restore`
preservou o que ninguém ia tocar.

⚠️ **O que mudou, mudou onde se esperava:** policies 23→26, tabelas `legal_*` 12→14 (as 14 com RLS),
gabarito 19→52 linhas em 4 perfis (19+33, e 33 é exatamente o que CLT e estágio gravaram),
constraints 294→314, gatilhos 33→34, linhas 111.885→113.598. Nenhum eixo de SEGURANÇA se moveu.

⚠️ **O aviso que morava aqui — «esta base é ANTERIOR ao corte do banco» — ficou aberto DOIS DIAS**,
de 08/09 a 10/09, e foi resolvido só quando o conector do Supabase voltou. Fica a lição: aviso que
manda remedir **não remede sozinho**, e enquanto ele está de pé o §7 inteiro é decoração. ⭐ Quem
quiser saber se um número daqui vale, olhe a data do cabeçalho acima, não o md5.

⭐ **Remedidas em 05/09/2026, 01h20 UTC: os NOVE valores saíram idênticos.** L86–L90 mexeram só em
TypeScript — nenhuma migration, nenhuma função, nenhuma policy — e é exatamente esse o serviço que
o arame presta: dizer que o que ninguém ia tocar continua intacto.

⭐ **E remedidas de novo em 05/09/2026, 02h05 UTC, com DOIS EIXOS NOVOS.** Os nove valores antigos
continuam idênticos; os dois novos entraram porque nesta madrugada um deles pegou um defeito que
todos os outros deixaram passar — ver abaixo, no eixo das concessões.

🔴 **Elas mudam de propósito quando uma policy, uma função ou o gabarito muda. Nesse caso,
REMEÇA NO MESMO DIA e troque o número aqui.** ⚠️ Isto já custou um alarme falso: em 03/09/2026 eu
levei para um prompt o md5 das 15 funções medido **antes** de a `legal_worker_gabarito` mudar de
assinatura, e cobrei o valor velho como se fosse prova de que nada tinha sido tocado. **Impressão
digital carregada por cima de uma mudança intencional não é arame de tropeço: é armadilha para
quem passa depois.**

⭐ **E o corolário, de 04/09:** quando um md5 mudar de propósito, **ponha o novo no aceite do
prompt seguinte**. Um md5 velho no aceite «falha» corretamente e não ensina nada; um md5 certo
pega o que ninguém pediu.

```sql
-- policies das tabelas legal_* → 26 · 6730f63e217ccc5bdc1770fb48fc5b5a  (era 23 · c3cfb442…)
select count(*), md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||
       coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))
  from pg_policies where schemaname='public' and tablename like 'legal%';

-- funções legal_worker_* → 15 · 75aeec1318acd98ceb997be9f4a19ead  ⭐ IDÊNTICO ao Lovable
select count(*), md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%';

-- ⭐ as MESMAS funções, tirando a gabarito → 14 · facf5817dc1525f5109df7f1db9dae9d  ⭐ IDÊNTICO
-- Vale mais que o md5 dos 15 quando se está mexendo NA gabarito: ele responde
-- «o que eu não ia tocar continua intacto?», que é a pergunta que interessa.
-- ⭐ A ideia generaliza: antes de mexer numa função, meça o md5 de TODAS MENOS
-- ELA e leve esse número para o aceite. Foi assim que o L79 provou que só a
-- `legal_worker_concluir` tinha mudado.
select count(*), md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%'
   and p.proname <> 'legal_worker_gabarito';

-- 🔴 este tem de dar SEMPRE ZERO: nenhuma legal_worker_* alcançável pelo navegador
-- ⚠️ 05/09: passou a cobrir TAMBÉM `authenticated`. Media só `anon` — e `anon` é o
-- papel de quem não fez login. Quem entra no M4 é `authenticated`. Uma função aberta
-- só a `authenticated` dava ZERO aqui e era alcançável por qualquer um dos 16.
select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%'
   and (has_function_privilege('anon', p.oid, 'EXECUTE')
     or has_function_privilege('authenticated', p.oid, 'EXECUTE'));

-- tabelas legal_* → 14, e as 14 com RLS ligado  (eram 12/12; as duas novas nasceram com RLS)
select count(*), count(*) filter (where c.relrowsecurity)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' and c.relname like 'legal%';

-- o gabarito, em três eixos independentes → 52 linhas em 4 perfis (eram 19)
--   texto  · ddfac6b66deefc7477e69414273e0988   (era a16087b5…)
--   faixa  · c9414f3e4bce9a802a1139143af95371   (era f9296bf4…)
--   tipos  · 4fdb974646d181919f7edbfbeb64399f   (era 7c84a4e7…)
-- ⭐ 19 + 33 = 52, e 33 é exatamente o que CLT (18) e estágio (15) gravaram em 09/09.
--    A aritmética fecha contra o registro — é assim que se sabe que o salto foi intencional.
-- ⭐ Separados de propósito: o worker lê os três, e uma migration que mexe num
-- costuma NÃO dever mexer nos outros. Junto num md5 só, não se sabe qual moveu.
-- ⭐ A separação se provou em 04/09: a `0029` mexeu no TEXTO de dois campos, e
-- `faixa` e `tipos` não se moveram — foi assim que o aceite provou o escopo.
select count(*),
       md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,
       md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||
                      coalesce(max_num::text,'~'), E'\n' order by perfil, campo)) as faixa,
       md5(string_agg(perfil||'|'||campo||'|'||tipo, E'\n' order by perfil, campo)) as tipos
  from public.legal_gabaritos;

-- ⭐⭐ AS CONCESSÕES: de 142 funções em public, 65 alcançáveis por `anon`
--    e 120 por `authenticated`. (Eram 135 · 64 · 114 em 05/09.) O único eixo que pegou o defeito.
-- 🔴 Na madrugada de 05/09, o banco restaurado no Supabase de São Paulo deu 135 e 135:
--    TODAS abertas, inclusive as 15 `legal_worker_*`. Os outros oito eixos deram certo —
--    contagem de tabelas, de policies, de funções, os md5 todos: a estrutura estava
--    idêntica, e a porta estava escancarada. Causa: o Supabase tem um
--    `ALTER DEFAULT PRIVILEGES ... GRANT EXECUTE ... TO anon, authenticated` no schema
--    `public`, e o `REVOKE ... FROM PUBLIC` que o `pg_dump` escreve NÃO desfaz concessão
--    nominal. É a mesma armadilha que a migration `0020` já documentava — e mesmo assim
--    passou, porque nenhuma impressão digital media privilégio. Agora mede.
-- ⚠️ E o ensaio anterior tinha dado 0 por acidente: eu havia rodado
--    `drop schema public cascade` nele, o que apaga o `pg_default_acl` junto. Ensaio que
--    limpa o schema NÃO reproduz o defeito. Restaure em projeto virgem para medir isto.
select count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE')) as anon,
       count(*) filter (where has_function_privilege('authenticated', p.oid,'EXECUTE')) as auth,
       count(*) as total
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';

-- constraints de public → 314 · ec9986eae12e2f674a2af3872306747a  (eram 294 · a09a619b…)
-- ⭐ EIXO NOVO em 05/09. Pega o que os outros não pegam: FK, check, unique e not-null
--    são o que uma restauração perde calada — o dado entra, a regra não vem junto.
--    Este md5 bateu igual entre o Lovable Cloud e São Paulo em 05/09, 02h01 UTC.
select count(*), md5(string_agg(c.conrelid::regclass::text||'|'||c.conname||'|'||
       pg_get_constraintdef(c.oid), E'\n' order by c.conrelid::regclass::text, c.conname))
  from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public';

-- ⭐⭐ AS PORTAS DO VAULT → 2 funções · 62607baa9c359f0ecf31375e58c6e182
--    1 com guarda no corpo · 0 alcançáveis por anon. ⭐ IDÊNTICO em 10/09 — a guarda
--    do corpo continua lá, e é o único eixo capaz de perceber se alguém a tirar.
-- 🔴 Ninguém — nem `anon`, nem `authenticated`, nem `worker_banco` — alcança o
--    schema `vault` ou a view `decrypted_secrets`. A ÚNICA porta são funções
--    SECURITY DEFINER, e elas se defendem de DUAS maneiras opostas, ambas certas:
--      · `evo_secret_key`          ACL larga (`authenticated`) + `has_role` NO CORPO
--      · `banco_worker_credenciais` ACL apertada (worker/service_role) + sem corpo
--    ⚠️ Não «uniformize» as duas. A primeira é chamada por PESSOA logada (dez
--    pontos de `evo.functions.ts`, todos com `context.supabase`); revogar de
--    `authenticated` derruba a integração. E trocar para o cliente admin também
--    derruba: com `service_role` não há usuário, `auth.uid()` vira NULL e a
--    própria guarda recusa todo mundo. A segunda é chamada pelo WORKER, um papel
--    de banco — ali a porta apertada é que é a defesa.
--    ⭐ Este md5 existe porque a guarda de uma delas mora no CORPO: se alguém
--    tirar o `IF NOT has_role`, nenhum outro eixo percebe.
select count(*),
       md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname)),
       count(*) filter (where pg_get_functiondef(p.oid) ilike '%has_role%')       as com_guarda,
       count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE'))    as expostas
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prokind='f'
   and pg_get_functiondef(p.oid) ilike '%decrypted_secrets%'
   and p.proname <> 'tg_care_machine_notify_stopped';

-- migrations aplicadas, drizzle → 31 (arquivo 0030). Inalterado em 10/09.
select max(id) from drizzle.__drizzle_migrations;

-- 🔴 EIXO NOVO em 10/09: O TERCEIRO LIVRO, que o §4.3 não nomeia → 29 linhas ·
--    versão máxima 20260909205305. É o que o MCP do Supabase realmente escreve, e ele
--    NÃO é o `drizzle.__drizzle_migrations` (31) nem o `_journal.json` do repositório.
--    ⚠️ Conferir o journal não basta quando outra conversa está rodando: ela aplica no
--    banco antes de escrever o arquivo. Em 09/09 o journal dizia `0041` livre enquanto
--    dez `0041_*` já estavam aplicadas aqui. TRÊS livros, e só este vê o que acabou de rodar.
select count(*), max(version) from supabase_migrations.schema_migrations;

-- ⭐⭐ CINCO EIXOS NOVOS em 06/09, medidos na restauração para São Paulo.
--    Os três primeiros pegam o que TODOS os outros deixavam passar.

-- linhas, TABELA A TABELA → 87 tabelas · 113598 linhas · e218c32339b73b9a73970a3780253902
--    (eram 82 · 111885 · 457d3660… em 06/09)
-- 🔴 Total sozinho não prova nada: perder 40 numa tabela e ganhar 40 noutra dá o
--    mesmo total. O md5 de `tabela|contagem` pega. (22 tabelas vazias, em 06/09 e em 10/09.)
select count(*)::int as tabelas, sum(n)::bigint as linhas,
       md5(string_agg(t||'|'||n::text, E'\n' order by t)) as impressao
from (select c.relname::text as t,
       (xpath('/row/cnt/text()', query_to_xml(
         format('select count(*) as cnt from public.%I', c.relname), false, true, ''
       )))[1]::text::bigint as n
      from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
     where ns.nspname='public' and c.relkind='r') s;

-- sequências → 6 · 0d37f1530b7098043653d817e06af739 · nenhuma nunca-usada
--    ⚠️ O md5 mudar aqui é ESPERADO: `last_value` anda a cada insert. O que importa é
--    a contagem (6) e o `nunca_usadas` (0) — este md5 só serve dentro do mesmo dia.
-- 🔴 Restore que traz o dado e deixa a sequência em 1 passa em TODA conferência de
--    estrutura, e quebra no primeiro insert de segunda-feira, com chave duplicada.
select count(*), count(*) filter (where last_value is null) as nunca_usadas,
       md5(string_agg(schemaname||'.'||sequencename||'|'||
           coalesce(last_value::text,'~'), E'\n' order by schemaname, sequencename))
  from pg_sequences where schemaname='public';

-- gatilhos de public → 34 · 3bfc6d7655b61cfb4caeb31f7d6736c1  (eram 33 · 48b09f4e…)
select count(*), md5(string_agg(pg_get_triggerdef(t.oid), E'\n' order by c.relname, t.tgname))
  from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
 where not t.tgisinternal and n.nspname='public';

-- 🔴 o gatilho de auth.users → tem de dar 1
-- Previsto por escrito em 05/09 e confirmado em 06/09: `pg_restore --schema=public`
-- NÃO leva objeto do schema `auth`. O gatilho `on_auth_user_created` mora em `auth`,
-- a função `handle_new_user` mora em `public` — o restore traz metade. Sem ele,
-- cadastro novo não cria linha em `profiles`: não quebra hoje, quebra no 17º
-- usuário, sem erro na tela.
select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='auth' and c.relname='users' and not t.tgisinternal;

-- livro-caixa do drizzle → 31 linhas · d2513e8730d7b53ded2df590d072ce4e  ⭐ IDÊNTICO
-- ⚠️ O schema `drizzle` também mora fora do `public` e também não atravessa o
--    restore. Sem ele, um `drizzle-kit migrate` futuro tenta reaplicar as 31 num
--    banco onde tudo já existe.
select count(*), md5(string_agg(id::text||'|'||hash||'|'||created_at::text, E'\n' order by id))
  from drizzle.__drizzle_migrations;
```

⚠️ **Compare seção por seção, nunca md5 do arquivo inteiro** quando estiver conferindo documento —
o cabeçalho muda de propósito e dá alarme falso.

---

## 8. O registro

Ao fim de qualquer sessão que produza **decisão, correção, medição, plano, desenho, bug, regressão,
build publicada ou não, pendência, erro do assistente ou lição de método** — crie **um arquivo
novo** em `M4/log/AAAA-MM-DD_HHMM_assunto.md` (UTC), com frontmatter `data / titulo / estado` e o
corpo em bullets.

🔴 **NUNCA escreva em arquivo que você não criou nesta sessão.** Correção é arquivo novo, nunca
edição. Não numere seção — o número é atribuído na consolidação. A convenção completa está em
`M4/CONVENCAO_documentos.md` — no clone desde 11/09 (`e7e85282`); até 10/09 `M4/` tinha só `log/`,
`HANDOFF_leitor.md` e `INDICE.md`, e a convenção vivia no Projeto do claude.ai. ⚠️ Ela ainda cita
`Documento_Bruto*.md` e `CONSOLIDACAO_INDICE.md` por caminho — os três também estão em `M4/`.

🔴 **O destino é `M4/log/` do CLONE PRINCIPAL — e worktree não tem, nem registro nem memória.** Em
09/09 uma sessão rodou no worktree `legal-trabalhista` e os três registros dela foram parar em
`~/Downloads/m4-log/`: fora do git, na raiz do `Downloads`, disjuntos dos cinco que estavam no lugar
certo. ⚠️ **E a perda é DUPLA, medida em 10/09: a chave da memória automática é o CAMINHO do
diretório de trabalho**, com as barras viradas em traços — `-Users-…-m4-repo` tem 6 memórias, e
`…--claude-worktrees-legal-trabalhista` e `…--claude-worktrees-parcelas-variaveis` têm **zero**.
⭐ **«Uma sessão por worktree» (§0) resolve a colisão de escrita e CRIA esta perda; as duas coisas
são verdadeiras ao mesmo tempo.** Em worktree: escreva o registro no clone principal, e não conte
com memória nenhuma — nem a sua, nem a das sessões anteriores.

🔴 **A PORTEIRA: nada entra no cofre sem `python3 scripts/porteira_do_cofre.py --staged` dar ZERO
bloqueio.** O cofre vai para o GitHub, e o histórico do git é permanente. Em 24 h de 11/09 passaram
três coisas que não deviam: **14 e-mails de terceiros** (a varredura daquela hora não tinha a
expressão de e-mail), **CPF com conta bancária** (pego na porteira, por sorte de ter a expressão) e
**a senha inicial dos `.p12`** — que nenhuma das nove expressões via, e que um agente achou lendo o
arquivo inteiro. Depois, na varredura que nasceu disso, mais **13 bloqueios que já estavam no `main`**:
um segredo de webhook de 64 hex, um token de convite e os mesmos e-mails em mais oito arquivos.
⭐ **O que fica e o que vira marcador:** CNPJ fica (pessoa jurídica); e-mail de sistema (`@m4gestaofitness`)
e caixa genérica (`support@`) ficam; **CPF, e-mail de pessoa, telefone de pessoa, JWT (mesmo `anon`),
chave, hash, senha, hex de 48+ e nome ao lado de dado trabalhista viram `[… redigido]`** — e a mensagem
do commit diz o que foi redigido, que é o ponteiro que o §8 exige em vez de edição. **Redação é a única
exceção ao append-only**, e é exceção porque dado pessoal no GitHub é pior que registro editado.
🔴 **A régua que detecta é a MESMA que esconde — e é testada num caso sintético ANTES de tocar em
arquivo real.** Em 11/09 uma máscara diferente da detecção imprimiu uma senha inteira na conversa; horas
depois, um `create_secret('<hex>')` passou pelo contexto de outra. Toda régua nova entra no script **com
um caso no autoteste**, senão ela não existe. E nunca se lê `vault.decrypted_secrets` — nem para conferir.

⚠️ **Erro do assistente é obrigatório no registro.** É a parte mais valiosa: é o que impede repetir.

⭐ **Toda decisão registra a REVERSIBILIDADE: dava para voltar, e a que custo.** Este projeto é
feito de atos que não voltam — push no `main` **é** publicar (§0), `DROP`+`CREATE` apaga a ACL
(§4.3), releitura perde a conferência (§6.2), `ALTER TYPE ADD VALUE` não se desfaz (§4.3), e o §9
proíbe apagar dado. Mesmo assim a palavra não aparecia **uma vez sequer** neste arquivo até 10/09.
Quem lê o registro depois precisa saber se estava diante de uma porta ou de um alçapão.

⚠️ **`estado:` é afirmação sobre um mundo que se move, congelada na hora da escrita — e registro é
append-only, então ela nunca se corrige.** Medido em 10/09: três registros de 09/09 dizem «nada no
`main`» e os commits `10001cd1`, `079a5f7c` e `4be3888c` **já estão em `origin/main`**. ⭐ Quem
corrige é o `M4/INDICE.md`, que é curado e pode ser reescrito. Registro novo entra no índice; número
que morre, edita-se a linha do índice — nunca o registro.

⚠️ **O relógio do contêiner pode estar errado.** Tire a data do relógio do Mac (`date -u`) — três
arquivos já saíram com a data de um dia antes.

---

## 9. O que não se faz aqui

Instruções do Gustavo, e valem para qualquer agente neste repositório:

- **Não lidar com credencial.** Não criar conta, não digitar nem gerar senha, não ler segredo para
  dentro da conversa, não preencher cartão, não fazer login por ninguém. Chave que passa pelo chat
  fica no histórico do chat.
- **Não mandar e-mail de teste** — nem para endereço real, nem para inventado.
- **Não apertar «Confirmar» numa conferência.** O `conferido_por` registra quem atestou; atestar é
  ato de pessoa.
- **Não apagar dado do banco.**
- **Publicar em produção só quando ele pedir, no momento.**
- **Prompt entregue contém só o prompt**, numerado, sem comentário em volta.

---

## 10. O que este arquivo NÃO tem

Pendências, números do dia, o que está em preview e o que está no ar — **isso envelhece**. Está em
`M4/log/`, um arquivo por sessão, e é de lá que se recupera o estado. Aqui ficam só as regras que
valem na próxima vez.

⭐ **Ao abrir, comece pelo `M4/INDICE.md`, não pelos registros.** Ele é a camada CURADA — uma linha
por documento, nomeando o achado com a régua, para você decidir se abre o arquivo **sem** abrir o
arquivo. Medido em 10/09: 5.849 bytes de índice para 72.442 de acervo, **12,4×** — a mesma
proporção a que o `MEMORY.md` da memória automática chegou sozinho (12,7×).
⚠️ **É o único arquivo do cofre que pode ser reescrito.** O registro é append-only e por isso nunca
se corrige; o índice existe justamente para carregar a correção.
