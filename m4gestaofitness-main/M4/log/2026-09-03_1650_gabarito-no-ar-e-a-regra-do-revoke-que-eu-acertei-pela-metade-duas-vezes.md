---
data: 2026-09-03 16:50 UTC
titulo: O gabarito no ar — e a regra do revoke que eu acertei pela metade, duas vezes
estado: NO AR (migrations 0020–0023), conferido por medição direta
---

## L69c — as duas funções fechadas (commit `392e04d6`, migrations `0020`/`0021`)

- `legal_worker_data_documento` e `legal_worker_uso` saíram de `anon`/`authenticated`.
- **Conferido por medição:** `has_function_privilege('anon', …)` falso nas **treze**; dados
  intactos (`2 / 3 / 2`); 21 policies com `23f0579add3738e6183b05c91d60b871`.

## ⚠️ A varredura larga — e o segundo alarme meu que não se sustentou

- Rodei eu mesmo: **56 funções `SECURITY DEFINER` que o `anon` alcança** no schema `public`.
- Fui ler as três de nome pior — `wipe_unit_finance`, `banco_conexao_credenciais_gravar`,
  `revoke_finance_access`. **As três abrem com a própria trava:**
  `if not has_role(auth.uid(), 'admin') then raise exception 'forbidden'`. Para chamador anônimo
  `auth.uid()` é nulo e elas recusam.
- ⭐ **A leitura certa, que vale mais que o alarme:** este projeto **se defende dentro da função, não
  na porta**. Cinto por dentro. E é por isso que a `legal_worker_uso` era o buraco real — ela é a
  única que **deliberadamente não valida nada** («medir nunca pode derrubar o que se mede»), então
  não tinha cinto por dentro. **A família `legal_worker_*` inteira é a que não checa `auth.uid()`,
  porque atende papel do Postgres e não usuário com JWT. O escopo do L69b+L69c estava certo.**
- ⚠️ **Li 3 das ~25 que escrevem.** É evidência de que a convenção vale, **não prova**. Fica pendente.

## 🔴 A descoberta que salvou o L70: tabela nova nasce aberta, e não tem corpo para se defender

```
ALTER DEFAULT PRIVILEGES em public, objeto 'r' (tabela):
  anon = arwdDxtm   authenticated = arwdDxtm
```

- `arwdDxtm` é **tudo**: select, insert, update, delete, truncate, references, trigger.
- ⭐ **Uma função pode abrir com `if not has_role(...) then raise 'forbidden'`. Uma tabela não tem
  corpo.** O único cinto é **RLS — e RLS nasce DESLIGADO.**
- As 10 tabelas `legal_*` de hoje estão todas com RLS ligado; a convenção já existia. **Sem o
  `enable row level security`, o L70 teria criado uma tabela que qualquer um na internet lê, escreve
  e apaga.**

## L70 — `legal_gabaritos` no ar (commit `5d177e31`, migrations `0022`/`0023`)

**Conferido por medição direta, não pelo relatório:**

- Tabela existe, **RLS ligado**.
- `locacao` = **8 campos**, ordem 1–8, 8 obrigatórios. `iptu` = **11 campos**, ordem 1–11,
  **7 obrigatórios**.
- ⭐ **Os 8 textos de `o_que_procurar` da locação conferidos um a um contra o array `CAMPOS` do
  `leitor-extrai.js`: idênticos.** É isso que faz os dois contratos já conferidos servirem de prova
  de que a mesa nova sustenta a mesa velha.
- **Uma policy só:** `legal_gabaritos_ler | SELECT | {authenticated} | legal_pode(auth.uid())`.
  **Nenhuma de INSERT/UPDATE/DELETE, de propósito** — gabarito muda por migration.
- `legal_worker_gabarito(text)` existe, ACL `postgres | service_role | worker_banco`.
- **14 funções `legal_worker_*`, nenhuma alcançável pelo `anon`.**
- **Nada existente mudou:** `campos 16 · faixas 7 · docs 3 · cadeias 2`. Policies `legal%`: **22**
  (21 + a nova).

## 🔴 Erro meu — a regra do `revoke`, acertada pela metade duas vezes, em metades diferentes

- **No L69 (`0019`)** escrevi `revoke all on function … from public`. 🔴 **Não alcança papel
  nomeado** — `anon` e `authenticated` recebem concessão explícita por `ALTER DEFAULT PRIVILEGES`.
  Resultado: abri a função para o navegador. Custou L69b.
- **No L70 (`0022`)** corrigi para `revoke execute … from anon, authenticated`. 🔴 **E aí não alcancei
  o `PUBLIC`**, que também ganha EXECUTE por padrão em função nova (isso é Postgres, independente do
  Supabase). **A função nasceu com `=X/postgres` de PUBLIC, e `anon` executaria por aí.**
  **O agente do Lovable percebeu e emitiu a `0023` para consertar.**
- ⭐ **A REGRA COMPLETA, que agora fica escrita:**

  ```sql
  revoke execute on function public.<nome>(<tipos>) from public, anon, authenticated;
  grant  execute on function public.<nome>(<tipos>) to service_role, worker_banco;
  ```

  **As duas metades. `public` é um conceito; `anon` e `authenticated` são papéis nomeados. Revogar
  de um não revoga do outro.**
- ⚠️ **E o mesmo vale para tabela**, com o agravante de que tabela não tem corpo: `enable row level
  security` **sempre**, e as policies explícitas.

## ⭐ O que isso muda na conversa sobre centralizar o trabalho aqui

- De manhã eu argumentei que o «segundo conferente» valia pouco, porque **o que pega defeito é a
  medição, não o segundo autor**. **Hoje o segundo agente pegou um erro meu.**
- ⚠️ **Sendo justo com os dois lados:** a medição *teria* pego — eu consultaria a ACL depois e veria
  o `=X/postgres` de PUBLIC sobrando. **Mas o agente pegou antes de subir, e explicou a causa.**
  Antes é mais barato que depois. **Reverto parcialmente o que eu disse: o segundo autor vale mais
  do que eu concedi.**
- ⚠️ **Outro erro meu, de postura:** ao ver o agente dizer «este prompt já foi executado», eu disse ao
  Gustavo **«não acredite nisso»** antes de medir. **Ele estava certo** — o L70 tinha sido aplicado
  mesmo. **Medir antes de opinar estava certo; editorializar antes de medir, não.** É a segunda vez
  hoje que eu levanto alarme pela forma e tenho de recuar (a primeira foi o `.env`).

## ⚠️ A divergência dos obrigatórios do IPTU — o agente está certo, eu errei no aceite

- O agente apontou: o aceite do L70 esperava **8 obrigatórios** no IPTU, mas o bloco de dados do
  próprio prompt marca **7 `true` e 4 `false`**. Ele copiou literal e sinalizou a contradição.
- ⭐ **7 é o número certo; a linha do aceite é que estava errada. NÃO fazer `update`.**
  O raciocínio dos quatro `false` está no gabarito medido: `solicitante` só existe porque o documento
  é 2ª via (uma 1ª via não teria), e `area_construida` fica vazia num terreno sem construção.
- ⭐ **E o princípio:** `obrigatorio` ainda não é usado por nada; ele passa a valer quando a tela
  desenhar ausência. **Marcar `true` no chute criaria ausências falsas no dia em que isso ligar —
  subestimar é o lado certo de errar num campo que vai gerar alarme.**

## ⚠️ Dois autores no mesmo `main`, agora visível no relógio

- `392e04d6` 16:16 (L69c, meu) → `5d177e31` 16:28 (L70, meu) → **`54b81e11` 16:32 «Criação do bloco
  care.convite» (a outra conversa)**. **Quatro minutos.** É a razão de a numeração das migrations ter
  pulado de `0019` para `0022`.

## Pendências ao fim

- ⏳ **O prompt do leitor na Fly montar a partir do `legal_worker_gabarito`** —
  `~/worker-banco/leitor-extrai.js`, 31047 bytes. ⚠️ **Fora do Lovable**, e sem git na pasta:
  versionamento é `.bak-antes-<coisa>-<data>`.
- ⏳ **A tela ler o gabarito** — é o que muda o «13 de 23», porque o denominador passa a ser o
  tamanho do gabarito em vez da contagem do que o leitor produziu. **É correção, não regressão, mas o
  número na tela vai mudar.**
- ⏳ **L68** — as palavras do balão; o cartão de IPTU ainda diz «Sem contrato no M4 Legal».
- ⏳ **Cadastrar o IPTU de Taipas**; ⚠️ **divergência da RDP** (cadastro dia 20, Notificação
  22/02/2026).
- ⏳ **Teste combinado:** próximo prompt de TypeScript escrito por mim direto no clone, sem passar
  pelo agente. ⚠️ **Antes disso: `npm ci` em `~/Downloads/m4-repo`** — medi que há rede no shell do
  Mac, que existe `package-lock.json` e que `build`/`test` são `vite build`/`vitest run` (npm dá
  conta; bun só para `test:roteador`). **O `.env` local NÃO tem `DATABASE_URL`**, então migration
  continua com o Lovable.
- ⚠️ **Convenção de branch antes do teste** — dois autores num `main` só.
- ⏳ As ~22 funções `SECURITY DEFINER` que escrevem e que eu não li.
