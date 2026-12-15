---
data: 2026-09-06T14:27:00Z
titulo: O banco atravessou inteiro — e dois objetos fora do `public` ficaram para trás
estado: RESTAURAÇÃO ACEITA · 2 defeitos achados e corrigidos · corte parado antes da troca das variáveis
---

- ⭐ **São Paulo tem o M4 inteiro.** Export pedido 11:07, e-mail 11:09, baixado 11:13, restaurado
  11:2x. `m4gestaofitness_260906.backup` · **10.295.419 bytes** ·
  `2c30c89b664ad6aa8bf01feaf750947b0542c44f52b2b249346b4594be784619` · cabeçalho `PGDMP`.
- **O corte ainda não aconteceu.** As sete variáveis continuam apontando para o Lovable Cloud
  (`umwcyhvhtukgknhrvvee`). O app ao vivo não mudou de banco.

#### O aceite — 12 eixos, mais 8 que não estavam no runbook

| eixo | origem | São Paulo |
|---|---|---|
| tabelas / funções / policies em `public` | 82 · 135 · 159 | **iguais** ✅ |
| constraints | 294 · `a09a619b0048cbc5283b79c6b832eb9c` | **igual** ✅ |
| funções por `anon` / `authenticated` | 64 / 114 | **64 / 114** ✅ |
| 🔴 `legal_worker_*` alcançáveis | 0 | **0** ✅ |
| policies `legal%` | 23 · `c3cfb4422bf0c14078214d8d9ab68964` | **igual** ✅ |
| funções `legal_worker_*` | 15 · `75aeec1318acd98ceb997be9f4a19ead` | **igual** ✅ |
| as 14 sem a `gabarito` | `facf5817dc1525f5109df7f1db9dae9d` | **igual** ✅ |
| gabarito · texto / faixa / tipos | `a16087b5…` / `f9296bf4…` / `7c84a4e7…` | **iguais** ✅ |
| tabelas `legal%` / com RLS | 12 / 12 | **12 / 12** ✅ |
| usuários / senhas bcrypt | 16 / 12 | **16 / 12** ✅ |
| ⭐ **gatilhos de `public`** | 33 · `48b09f4e0381a29d34a9cadd980f9b7d` | **igual** ✅ |
| ⭐ **linhas, tabela a tabela** | 111.885 · `457d3660a04613dd34d392d1ef1003db` | **igual** ✅ |
| ⭐ **sequências** | 6 · `15e0ed8a1cefc1211a1ea65664926d2e` | **igual** ✅ |
| ⭐ **FKs para `auth.users`** | 33 | **33** ✅ |
| ⭐ **storage `care-photos`** | 123 · 61.036.550 B · `235da14d…` | **igual** ✅ |
| ⭐ **storage `legal-contratos`** | 5 · 151.783.899 B · `73afd837…` | **igual** ✅ |

- ⭐ **Três eixos novos, e o de linha por tabela é o que faltava.** Contagem total de linhas não
  prova nada sozinha — uma tabela perder 40 linhas e outra ganhar 40 dá o mesmo total. O md5 de
  `tabela|contagem` das 82 pega isso. Deu igual, e com as **mesmas 22 tabelas vazias** dos dois
  lados.
- ⭐ **Sequências entram no arame para sempre.** Restore que traz o dado e deixa a sequência em 1
  não quebra na conferência — quebra no primeiro `insert` de segunda-feira, com chave duplicada.
  As 6 vieram com `setval` correto.

#### A armadilha das default privileges morreu como previsto

- O `pg_restore` cuspiu **exatamente 3 erros**, todos
  `permission denied to change default privileges`, nas `ALTER DEFAULT PRIVILEGES FOR ROLE
  supabase_admin`. **São os 3 que a gente queria que falhassem.**
- ⭐ **O `drop schema public cascade` resolveu sozinho o que exigia 92 `revoke` no ensaio.** Apagar
  o schema apaga a entrada em `pg_default_acl`; o restore então devolve 64/114 naturalmente. A
  migration `m4_fecha_anon_e_authenticated` **não foi necessária**.
- As default privileges do dono `postgres` voltaram sozinhas com o restore, idênticas às da origem
  (o arquivo `04_default_privileges.sql` virou no-op). As do dono `supabase_admin` não voltaram e
  **não podem** — o mesmo erro de permissão. Divergência real, na direção segura: função criada por
  `supabase_admin` em `public` não ganha `EXECUTE` automático para `anon`.

#### 🔴 Defeito 1 — o schema `drizzle` não atravessou

- O restore rodou com `--schema=public`. **`drizzle.__drizzle_migrations` mora fora do `public`** —
  não veio. São Paulo ficou sem o livro-caixa das migrations.
- **Consequência:** um `drizzle-kit migrate` futuro veria zero aplicadas e tentaria reaplicar as 31
  contra um banco que já tem tudo.
- ✅ **Corrigido**: schema e tabela recriados, as 31 linhas copiadas da origem, sequência em 31.
  Impressão `d2513e8730d7b53ded2df590d072ce4e` — **idêntica à da origem**.
- ⭐ **A lição generaliza:** `--schema=public` é a decisão certa (não se deve sobrescrever `auth` e
  `storage` do projeto novo) — **mas ela tem consequência, e a consequência não estava listada.**
  O que mora fora do `public` e é do M4 tem de ser enumerado, não presumido.

#### 🔴 Defeito 2 — o gatilho de `auth.users`, previsto em 05/09, aconteceu

- O registro de **05/09 14:50** já tinha medido e avisado: `on_auth_user_created` mora em `auth`,
  a função `handle_new_user` mora em `public`, e o restore traz metade. **Aconteceu exatamente
  assim:** São Paulo com **0 gatilhos** em `auth.users`.
- ✅ **Corrigido**, com o `public.` na frente como aquele registro pedia. Definição resultante
  byte a byte igual à da origem.
- ⭐ **O aviso escrito num domingo salvou o domingo seguinte.** O defeito é silencioso — não
  quebraria hoje, quebraria no 17º cadastro, sem erro visível.

#### O que a comparação de gatilhos ensinou de novo

- Os dois bancos têm **39 gatilhos não-internos**, **6 fora do `public`** — e as impressões
  **diferem**. A diferença é uma troca de um por um, e é infraestrutura, não M4:
  origem tem `cron.job.cron_job_cache_invalidate` (pg_cron, que São Paulo não tem); São Paulo tem
  `realtime.subscription.tr_check_filters`.
- ⚠️ **Impressão digital que difere não é defeito até se saber POR QUE difere.** O par de contagens
  iguais (39 e 39, 6 e 6) com md5 diferente é justamente o formato que obriga a abrir e olhar.

#### Divergência conhecida, deixada de propósito

- `supabase_migrations.schema_migrations`: origem **107**, São Paulo **4** (as quatro do ensaio de
  05/09). É o livro-caixa do CLI do Supabase, não o do M4 — o M4 usa o `drizzle`. Nada em tempo de
  execução lê essa tabela.
- ⏳ **Vira pendência do Plano A**, quando for conectar Supabase ↔ GitHub: ou registrar as 107 como
  aplicadas, ou aceitar que a linha de partida do CLI é aqui.

#### Erro meu nesta sessão

- ⚠️ **Fiz o Gustavo colar o `01_preparar_sao_paulo.sql` à mão.** Ele perguntou por que, já que eu
  tenho conexão com o Supabase — e estava certo. **Colar à mão é o caminho MENOS seguro**: foi
  exatamente assim que o bloco caiu no editor do Lovable em 05/09. Na chamada por ferramenta o
  projeto vai escrito no comando e não existe editor errado. Do `03` em diante rodei eu.
- 🔴 **O que continua sendo dele, e não muda:** o `pg_restore` (o dump é binário e a conexão só
  leva texto SQL) e **qualquer coisa que peça senha**.

#### Fica aberto

- ⏳ **Fase 7 — as sete variáveis.** Origem confirmada: `umwcyhvhtukgknhrvvee`. O `.env` usa
  `PUBLISHABLE_KEY` no formato **JWT legado (`eyJ...`)**, então a chave de São Paulo tem de ser a
  `anon` legada, não a `sb_publishable_...`.
- ⏳ **Verificar antes de tudo se o `.env` é editável no editor do Lovable** — com o Cloud
  conectado ele pode ser gerado e travado. Se estiver travado, o corte não é como está desenhado.
- ⏳ Fase 7 (resto): `SUPABASE_SERVICE_ROLE_KEY` nos Secrets · dois `fly secrets set` ·
  `care_webhook_secret` novo nos dois lados · publish.
- ⏳ Fase 9: resalvar as 3 chaves do EVO pela tela de admin.
- ⏳ Acrescentar ao §7 do `CLAUDE.md`: linhas por tabela, sequências, gatilhos de `public`,
  gatilho de `auth.users`, e o livro-caixa do `drizzle`.

