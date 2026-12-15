---
data: 2026-09-10T18:59:00Z
titulo: O clone falava com o banco do Lovable sem dar erro — e o §7 é remedido contra São Paulo dois dias depois do aviso
estado: commitado em `a51892e8`, `ab4484e0` e `2161b747`, ramificação `saldo-e-contrapartes`; medido às 18h59 UTC, nada no `main`
---

#### 🔴 O achado: não era «banco morto», era um banco vivo que não é nosso

- **O `.env` do clone apontava para `umwcyhvhtukgknhrvvee`** enquanto o §5 declara
  `mfksixaunpfmzbhfwqqq`. Eu chamei de «banco morto» e **estava errado duas vezes**.
- **Medido pelo MCP:** o projeto **não existe nesta conta** — só `mfksixaunpfmzbhfwqqq` (São Paulo,
  ACTIVE_HEALTHY) e `nygydokpmwsiznoelbac` (us-east-1, criado 21/08, que o §5 não menciona).
- **Medido por `curl` e `dig`:** ele **está no ar**, responde **401** como qualquer projeto Supabase
  sem chave, e resolve para o **mesmo IP** do nosso.
- **⭐ Logo: `bun run dev` neste clone não falhava. Conversava com um banco real, vivo, de outra
  conta, com o mundo de antes do corte de 08/09.** É o §6 numa roupa nova — *tela funcionando não
  prova qual host* — e aqui **nem erro havia para denunciar**. Toda medição de tela local desde
  08/09 mediu o mundo errado, e mediu sem falhar.
- **Reversibilidade:** total. Seis linhas num arquivo de texto; `git revert` desfaz.

#### O conserto, e de onde veio a chave

- **Seis linhas trocadas** em `a51892e8`: as duas `*_URL`, as duas `*_PUBLISHABLE_KEY` e também os
  dois `*_PROJECT_ID` — estes são **variáveis mortas** (medido: zero leitores em `src/`), trocados
  mesmo assim porque ref morto em arquivo é o que morde depois.
- **⚠️ O conector do Supabase caiu no meio disto**, então a chave publicável veio do **bundle
  público de produção**, que a serve a todo visitante (§4.1: «a chave `anon` é pública»). Conferida
  antes de usar por decodificação do JWT: `role=anon`, `ref=mfksixaunpfmzbhfwqqq`, **exatamente um**
  JWT no bundle. Depois, com o conector de volta, o painel devolveu a mesma chave — termina em
  `D4Nr_Y` nos dois. ⭐ **A chave nunca passou pelo chat** (§9).
- **⚠️ Uma escrita minha foi BLOQUEADA pelo classificador do modo automático** — gravar um JWT num
  arquivo dispara o guardrail. Não contornei; parei e pedi autorização ao Gustavo, que a deu.
- **Aceite:** `vite.loadEnv('production', cwd, 'VITE_')` devolvia `umwcyhvhtukgknhrvvee`; devolve
  `mfksixaunpfmzbhfwqqq`.

#### 🔴 O `.env` sai do git, e a armadilha que precedia o conserto

- **O `.env` estava RASTREADO** desde a era Lovable — três commits o tocaram, e ele ia junto em todo
  `git archive`. Medido: entrou na pasta limpa onde rodei a suíte.
- **⚠️ Não era vazamento.** Só chaves `PUBLISHABLE`, nenhuma `SERVICE_ROLE` — e o §1 registra que o
  `.env` já produziu alarme falso uma vez, em 03/09. Medi antes de acusar, e não repeti.
- **🔴 A armadilha:** `!.env.example` na linha 39 **não funcionava**, porque `.env*` na linha 43 vinha
  depois e vencia — **padrão posterior sobrepõe anterior**. Sem consertar isso, `git add
  .env.example` não faria nada e ninguém perceberia.
- **Escolhi REMOVER a linha 43**, não mover a negação. Medido: não existe neste repositório nenhum
  arquivo `.env`-alguma-coisa **sem ponto**, então a 43 é 100% redundante com a 37 (`.env`) e a 38
  (`.env.*`). E ela estava arquivada sob o comentário «estado local do Claude Code», onde não
  pertence. ⭐ **Apagar regra redundante e mal-arquivada é melhor que criar dependência de ordem**,
  que a próxima edição quebra sem avisar.
- **`ab4484e0`:** `git rm --cached .env` + `.env.example` com os seis nomes e a chave como
  **marcador**. Chave real ali faria o arquivo virar segunda fonte que envelhece (§2.1) — o mesmo
  defeito que o conserto desfazia.
- **Reversibilidade:** total; `git revert` devolve o rastreamento, e o arquivo nunca saiu do disco.

#### ⭐ O §7 remedido — quatro eixos voltaram IDÊNTICOS

- **O aviso «esta base é ANTERIOR ao corte do banco… remeça» ficou aberto DOIS DIAS**, de 08/09 a
  10/09. ⭐ **Lição: aviso que manda remedir não remede sozinho, e enquanto ele está de pé o §7
  inteiro é decoração** — nenhum md5 dali podia ir para um aceite.
- **Byte a byte idênticos ao Lovable:** as 15 `legal_worker_*` (`75aeec13…`), as mesmas 14 sem a
  gabarito (`facf5817…`), as duas portas do vault (`62607baa…`) e o livro-caixa do drizzle
  (`d2513e87…`).
- **🔴 Nenhum eixo de SEGURANÇA se moveu:** zero `legal_worker_*` alcançáveis por `anon` ou
  `authenticated`; vault com 1 guarda no corpo e 0 expostas; **o gatilho de `auth.users` presente**
  — é o que o `pg_restore --schema=public` perde calado; as **14** tabelas `legal_*` com RLS, e as
  duas novas nasceram certas (§4.2 respeitado por quem as criou).
- **O que mudou fecha contra o registro:** gabarito **19 → 52** linhas em 4 perfis, e **19 + 33 = 52**
  onde 33 é exatamente o que CLT (18) e estágio (15) gravaram em 09/09. Policies 23→26, constraints
  294→314, gatilhos 33→34, linhas 111.885→113.598 em 87 tabelas, concessões 135→142 com 64→65
  `anon` e 114→120 `authenticated`.
- **🔴 EIXO NOVO — o TERCEIRO livro-caixa:** `supabase_migrations.schema_migrations` tem **29 linhas**,
  versão máxima `20260909205305`. Não é o `drizzle.__drizzle_migrations` (31) nem o `_journal.json`.
  É o que o MCP do Supabase realmente escreve, e o único que vê o que outra conversa **acabou** de
  aplicar. **O §4.3 manda conferir dois lugares; são três.**
- **⚠️ Ressalva nova no md5 das sequências:** ele mudar é **esperado**, porque `last_value` anda a
  cada insert. Ali valem a contagem (6) e o `nunca_usadas` (0); o md5 só serve dentro do mesmo dia.

#### ⚠️ O conector do Supabase caiu, e minhas duas hipóteses estavam erradas

- **Sintoma:** `list_projects` funcionou; a chamada seguinte, `get_publishable_keys`, deu «Tool
  execution failed»; a próxima já veio «connection invalidated».
- **⚠️ Hipótese 1, minha, errada:** que fosse **escopo do `get_publishable_keys`** — a chamada que
  toca chaves. Derrubada medindo: `search_docs`, que **não lê nada da conta**, falhava igual. Era a
  conexão inteira.
- **⚠️ Hipótese 2, minha, errada:** que só uma **sessão nova** resolveria. O Gustavo desconectou e
  reconectou no painel e **esta sessão em andamento voltou a funcionar**.
- **⭐ O que fica:** o painel mostra o estado da CONTA; a sessão carrega um token próprio. Desconectar
  e reconectar alcança a sessão viva — não é preciso abrir outra.

#### ⚠️ Erros meus nesta sessão

- **⚠️ «`client.ts:33` é o único ponto que decide o host» — falso.** São **quatro**, todos lendo as
  mesmas variáveis: `client.ts:33`, `auth-middleware.ts:36`, `client.server.ts:33` (o cliente
  **admin, com service role**) e `sw-auth-mirror.ts:25`. Não era só a tela local torta: era o
  cliente privilegiado e a validação de sessão. Quem apontou foi outra conversa; eu confirmei
  medindo.
- **⚠️ «O `.env` não vai junto para a Vercel» — falso.** Vai: é rastreado, entra no build. O que
  mantinha produção certa é o `process.env` da Vercel **sobrepor** o arquivo. 🔴 **Consequência que
  ninguém tinha nomeado: produção depende dessa variável existir.** Tirar `VITE_SUPABASE_URL` de lá
  faria produção ler o Lovable **sem erro nenhum**.
- **⚠️ Declarei que a remoção da linha 43 não tinha funcionado.** Errado: `git check-ignore -v` sai
  com código **0 quando QUALQUER padrão casa, inclusive uma negação**, e meu `&&` leu «casou» como
  «ignorado». A régua que decide é `git add -n`. ⭐ **Segunda régua mal escrita minha no dia** — a
  primeira foi um `echo` incondicional que afirmou «vazio» sobre uma saída não vazia.
- **⚠️ Chamei de «banco morto» o que estava vivo**, e a diferença é o achado inteiro: morto dá erro,
  vivo não dá.

#### Ainda aberto

- **⏳ TRÊS `.env` de worktree ainda apontam para o Lovable** — `evo-tela-e`, `legal-trabalhista` e
  `parcelas-variaveis`. Não tocados: são de outras sessões. (A análise que pediu o conserto listava
  dois; são três.)
- **⚠️ `nygydokpmwsiznoelbac`**, projeto Supabase em `us-east-1` criado em 21/08, não aparece no §5.
  Ninguém sabe o que é.
- **⚠️ O conector da Vercel** vê o time `M4 Gestao Fitness` mas devolve lista de projetos vazia e 404
  no projeto — autenticado, sem permissão de leitura. Variáveis de produção não são conferíveis por
  ele.
- **⏳ A divergência dos três livros-caixa de migration** segue sem decisão (registrada às 15h14).
