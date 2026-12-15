---
data: 2026-09-03 16:17 UTC
titulo: O leitor sabe a categoria, o repositório clonado, e três portas que o navegador abria
estado: L69 e L69b NO AR; L69c escrito, não rodado
---

## ⚠️ Correção de data — três arquivos meus estão com o dia errado

- O relógio do meu contêiner estava **um dia atrasado**. Estes três documentos, escritos por mim,
  levam `2026-09-02` no nome quando os fatos são de **2026-09-03**:
  - `2026-09-02_1409_papeis-por-categoria-no-ar-e-a-linha-que-marcaria-todo-iptu-como-incompleto.md`
  - `2026-09-02_1437_a-linha-que-ficou-para-tras-consertada-e-a-prova-nos-dois-sentidos.md`
  - `2026-09-02_1503_publicado-tres-builds-de-uma-vez-e-a-conferencia-em-producao.md`
- **Nenhum sobrescreveu nada** (`replaced: false` nos três) e o conteúdo está correto — só o nome
  mente. Pela convenção, correção é arquivo novo: fica registrada aqui.
- ⭐ **Causa e conserto:** eu tirava a data do `date` do contêiner. Passo a tirar do relógio do
  computador do Gustavo (`device_bash date -u`), que bate com os carimbos do Lovable.

## L69 — `legal_worker_extrair_pegar()` devolve `perfil` e `tipo` (migration `0019`, commit `b3f9ffe`)

- 🔴 **O defeito que fechou:** a função da fila da extração devolvia só
  `(contrato_id, identificador, documentos, paginas)`. **O leitor não sabia o que estava lendo** — e
  rodaria o gabarito de locação em cima de uma Notificação de IPTU, devolvendo 8 «não encontrado» que
  viram 8 pendências falsas. **Medido: o «13 de 23» viraria «21 de 31».**
- **Duas travas do Postgres que moldaram o prompt:** `CREATE OR REPLACE` **não** consegue acrescentar
  coluna a um `RETURNS TABLE` (é `DROP` + `CREATE`), e **o `DROP` apaga a ACL**.
- ⭐ **E a medição que dispensou coordenar deploy na Fly:** o `agenda-leitor.js`, linha 120, pede as
  colunas **pelo nome** (`SELECT contrato_id, identificador, documentos, paginas FROM ...`). Coluna
  nova que ninguém pede não atrapalha — a migration foi sozinha.
- **Conferido:** assinatura com as seis colunas; `worker_banco` com EXECUTE; as outras 12 funções
  byte a byte (`5e230ea808dc9407c9d1243e2fa9c877`); 21 policies
  (`23f0579add3738e6183b05c91d60b871`); as duas cadeias em `extracao_status = 'ok'`.
- **Numeração:** saiu `0019`, não `0018` — **a outra conversa criou o
  `0018_care_invite_envio_registro`**. O commit `84a5992f` «Corrigiu seleção de unidade», dela, é o
  que mexeu em `src/` no mesmo push.

## 🔴 Erro meu — o L69 abriu uma porta para `anon` (corrigido no L69b, commit `8335c100`)

- **Depois do `0019` a ACL saiu:**
  `postgres | anon | authenticated | service_role | worker_banco`.
  **Antes era `postgres | service_role | worker_banco`.** Regressão minha.
- **Por quê, medido:** este projeto tem `ALTER DEFAULT PRIVILEGES` no schema `public` concedendo
  `EXECUTE` a `anon` e `authenticated` (por `postgres` **e** por `supabase_admin`).
- ⭐ **A REGRA que fica, e vale para toda função nova:** **toda função criada em `public` nasce
  chamável por `anon`.** 🔴 **`revoke ... from public` NÃO alcança isso** — `anon` e `authenticated`
  são papéis **nomeados** com concessão explícita; `PUBLIC` é outra coisa. **Tem de revogar pelo
  nome.** Eu escrevi `revoke from public` no `0019` achando que bastava.
- **Por que importava nesta função:** `SECURITY DEFINER` (roda como `postgres`, passa por cima de
  RLS), **escreve** (marca a cadeia como `rodando`), devolve `identificador`/`perfil`/`tipo`, e a
  chave `anon` é pública. Qualquer um poderia tirar da fila do worker a próxima cadeia,
  repetidamente.
- **L69b fechou:** `postgres | service_role | worker_banco`.

## 🔴 E sobraram duas, de antes (L69c escrito, não rodado)

- `legal_worker_data_documento` e `legal_worker_uso` continuam com `anon` e `authenticated`.
- 🔴 **`legal_worker_uso` é a grave, e não exige adivinhar nada.** Medido:
  `legal_ia_uso.contrato_id` é **NULLABLE** com FK `ON DELETE SET NULL`; RLS ligado mas a função é
  `SECURITY DEFINER` e passa por cima; a única policy (`legal_ia_uso_ler`) cobre **só SELECT**. E o
  corpo **não valida nada de propósito** — o comentário diz *«medir nunca pode derrubar o que se
  mede»*. **`legal_worker_uso(null,'x','{}')` insere.** Crescimento sem limite e envenenamento
  justamente da tabela que mede o custo do leitor. **2 linhas hoje.**
- ⚠️ **`legal_worker_data_documento`** escreve `data_documento` em `legal_documentos`, mas tem duas
  travas boas — citação com ≥12 caracteres úteis e o trecho **tem de existir** na página citada.
  Explorar exige um `documento_id` (UUID) e texto real do OCR. **Difícil, não impossível**; e as
  mensagens de erro servem de oráculo fraco de existência.
- ⭐ **A prova de que revogar é seguro, que eu não conseguia dar de manhã:**
  `rg -n '\.rpc\(\s*["'\'']legal_worker' src/` → **nenhuma ocorrência**. As três só aparecem em
  `src/integrations/supabase/types.ts`, que é tipo gerado. **O aplicativo nunca chama nenhuma
  `legal_worker_*`** — quem chama é o worker da Fly, por Postgres direto, como `worker_banco`.
- **L69c** revoga as duas e pede — **sem consertar** — a lista de todas as funções `SECURITY DEFINER`
  do schema `public` que o `anon` alcança, para cruzar com as chamadas reais do `src/`.

## ⚠️ Erro meu de método — eu confiro o que mudei, não a classe do que mudei

- L69 abriu o buraco. L69b fechou **a função que eu tinha mexido**. Só quando olhei **as treze** é
  que apareceram as outras duas. **Três prompts seguidos, cada um consertando o anterior.**
- ⭐ **A lição:** depois de mexer numa permissão, a pergunta certa não é «esta ficou certa?» e sim
  «**quantas outras têm a mesma forma?**». A varredura larga do item 5 do L69c é a correção.

## ⭐ O repositório no GitHub, e o que ele mudou

- **Lovable ↔ GitHub conectado:** `medeirosmoreiragustavo/m4gestaofitness`, privado, branch `main`,
  sincronia de duas vias.
- **Clone em `~/Downloads/m4-repo`, pasta conectada a esta sessão.** 6.330 commits, 487 arquivos
  `.ts`/`.tsx`.
- 🔴 **NÃO é acesso ao GitHub.** Medido: `git fetch` daquele shell dá `Host key verification failed`,
  e a `~/.ssh` do Gustavo **não** está montada. Não busco, não puxo, não empurro, não abro PR.
- ⚠️ **O clone é uma foto** e envelhece a cada commit do agente do Lovable. **Trava adotada:**
  comparar o HEAD do clone com o `commit_sha` mais recente do MCP; **se divergirem, avisar em vez de
  ler**. Conferido funcionando (`8335c100` dos dois lados).
- **Autenticação:** senha do GitHub para git foi desligada em 2021. Resolvido com chave SSH
  `ed25519` criada pelo Gustavo. **Nenhuma credencial passou por mim** e essa é a razão de eu ter
  recusado token, deploy key e montar a `~/.ssh`.
- ⭐ **O que o clone comprou, medido no mesmo dia:** a varredura `rg` que provou que nenhuma tela
  chama `legal_worker_*`; o histórico do `.env`; e a confirmação de que **sobrou zero comparação com
  a string `"contrato"`** em todo o `src/` — a busca que faltava quando o defeito do L67 passou.

## ⚠️ Erro meu — eu exagerei no alarme do `.env`

- Avisei que o `.env` versionado podia conter a chave `service_role` e a `DATABASE_URL` do
  `worker_banco`. **Levantei o alarme pela forma da situação, sem poder ver o conteúdo.**
- **Medido depois, sem abrir valores:** 685 bytes, **um único commit** (26/06/2026, pelo bot do
  Lovable), e as variáveis são `SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e as
  três `VITE_` equivalentes. **Nada de `service_role`, nada de `DATABASE_URL`, nada de
  `ANTHROPIC_API_KEY`** — esses estão nos Segredos de build do Lovable e nos secrets da Fly, que é
  onde devem estar.
- ⭐ **Não há o que rotacionar.** Fica só a higiene: `git rm --cached .env`, porque **arquivo já
  rastreado ignora o `.gitignore`** — o dia em que alguém puser um segredo de verdade ali, ele entra
  calado.
- ⚠️ **A ligação entre as duas descobertas:** a publishable key ser pública é *normal* — e é
  exatamente por isso que função chamável por `anon` importa. As duas coisas só fazem sentido juntas.

## Pendências ao fim

- ⏳ **L69c** escrito e entregue, **não rodado**.
- ⏳ **`legal_gabaritos`**: a mesa nova, migrar o gabarito da locação (os dois contratos conferidos
  servem de teste) e inserir o do IPTU, que já está medido em 4 documentos.
- ⏳ **O prompt do leitor na Fly montar a partir do gabarito** — `~/worker-banco/leitor-extrai.js`,
  31047 bytes, pasta conectada. ⚠️ Sem git ali; versionamento é `.bak-antes-<coisa>-<data>`.
- ⏳ **L68** — as palavras do balão. No ar, o cartão de IPTU ainda diz «Sem contrato no M4 Legal».
- ⏳ **Cadastrar o IPTU de Taipas** (`R JOAO CORREA CASTRO, 11-15`, cadastro `190.095.0042-9`,
  exercício 2026, R$ 4.689,00 → 10 × R$ 468,90, Fev–Nov/2026, dia 28).
- ⚠️ **Divergência da RDP**: cadastro diz `dueDay: 20`, a Notificação diz 22/02/2026.
- ⏳ `git rm --cached .env`; tirar o `M4_Plano_Amortizacao_Aricanduva_2026-08-11.pdf` da raiz do repo.
- ⏳ IPTU dos estacionamentos (adiado), franquia sem contrato, trabalhista e prestador sem documento.
- ⚠️ **Dívidas antigas**: `legal_invites.unit_id` morta; nome mentiroso do `0010`; a faixa desenhando
  `0 · 0 · 0` enquanto carrega; `/finance/convite` sem token; `scopeWording: "unidade"` do Care; o
  `conferiveis` contando o que o leitor produziu; e a soma do nível 1 que vai misturar aluguel e
  imposto no primeiro IPTU.
