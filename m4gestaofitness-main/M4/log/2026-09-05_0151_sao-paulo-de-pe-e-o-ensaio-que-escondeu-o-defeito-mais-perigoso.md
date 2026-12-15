---
data: 2026-09-05T01:51:00Z
titulo: São Paulo de pé — e o ensaio que escondeu o defeito mais perigoso
estado: BACKEND DEFINITIVO PRONTO E CONFERIDO · falta o Vault, os arquivos e o corte
---

- ⭐⭐ **O backend definitivo do M4 existe, em São Paulo, com os dados de hoje, e passou na
  conferência contra a origem viva.** Projeto **`M4 Gestao Fitness`**
  (`mfksixaunpfmzbhfwqqq`), **`sa-east-1`**, plano Pro, **US$ 10/mês** de compute do segundo
  projeto. **A produção não foi tocada em momento nenhum.**

#### 🔴 O achado da noite, e ele teria ido para produção calado

- **Depois do restore, as 135 funções de `public` estavam alcançáveis por `anon` E por
  `authenticated`.** Na origem são **64** e **114**. **Todas as 15 `legal_worker_*` abertas —
  o número que o `CLAUDE.md` §7 manda ser SEMPRE zero.**
- **A causa, e ela já estava documentada no próprio repositório:** o Supabase tem
  `ALTER DEFAULT PRIVILEGES` em `public` que concede `EXECUTE` a `anon` e `authenticated` em
  **toda função nova**. O `pg_dump` emite `REVOKE ... FROM PUBLIC`, e
  🔴 **`revoke from public` não desfaz concessão nominal** — é a frase exata da migration
  `0020_legal_worker_extrair_pegar_fecha_anon.sql`, de agosto.
- **O conserto:** 71 `revoke execute ... from anon` e 21 `from authenticated`, gerados **do
  estado real da origem**, não escritos à mão. Depois: `anon` **64 de 64**, `authenticated`
  **114 de 114**, `legal_worker_*` por `anon` e por `authenticated` **zero**.

#### 🔴 E o mais grave: o ensaio deu falso positivo neste eixo

- **No ensaio o número deu 0 e eu comemorei.** Deu 0 porque, lá, eu tinha rodado
  `drop schema public cascade; create schema public;` antes de restaurar — **e isso apagou os
  `pg_default_acl` do schema junto**.
- ⭐ **O ambiente de ensaio diferia do real exatamente no ponto que escondia o defeito mais
  perigoso da migração.** Se a gente tivesse ido do ensaio direto para o corte, o M4 estrearia
  no Supabase com 135 funções `SECURITY DEFINER` abertas para qualquer um com a chave `anon`.
- ⚠️ **Lição de método, e é maior que este projeto:** **ensaio em ambiente limpo não vale como
  ensaio.** Ou o ensaio roda num projeto criado do mesmo jeito que o definitivo, ou ele mente.
  **A limpeza que eu fiz por higiene foi a que apagou a prova.**

#### O que foi feito, na ordem

| passo | resultado |
|---|---|
| projeto criado | `sa-east-1`, ACTIVE_HEALTHY, **US$ 10/mês** |
| papéis `worker_banco` + `sandbox_exec` | criados **antes** do restore |
| extensões `pgcrypto`, `pg_net`, `supabase_vault` | ligadas |
| **export novo** | `m4gestaofitness_260905.backup`, **10.290.672 bytes**, 01:23:23 UTC |
| `pg_restore --schema=public` | **21 erros** — 18 FK para `auth` + 3 default privileges. Idênticos ao ensaio |
| `--data-only --schema=auth` (users+identities) | **1 erro** — identidades antes dos usuários |
| `--data-only --table=identities` (2ª passada) | **0 erros** |
| 25 FK para `auth.users` | recriadas |
| 3 buckets + 9 policies de storage | criados |
| **71 + 21 revogações** | a parede reconstruída |

#### A conferência final, contra a origem VIVA

| eixo | origem agora | destino |
|---|---|---|
| tabelas · enums · funções | 82 · 9 · 135 | ✅ |
| policies · RLS · triggers | 159 · 82 · 33 | ✅ |
| índices | 212 | ✅ |
| **constraints** | **294** | ✅ **294** |
| impressão digital das constraints | `bd83519d…e20c` | ✅ **idêntica** |
| FK para `auth.users` | 25 | ✅ |
| usuários · com hash · identidades | 16 · 12 · 19 | ✅ |
| funções por `anon` / `authenticated` | 64 / 114 | ✅ |
| **`legal_worker_*` por `anon`** | **0** | ✅ **0** |
| buckets · policies de storage | 3 · 9 | ✅ |

**E as seis impressões digitais do §7, medidas na origem AGORA:**

| eixo | md5 | destino |
|---|---|---|
| policies `legal_*` | `c3cfb442…8964` | ✅ |
| funções `legal_worker_*` | `75aeec13…9ead` | ✅ |
| as 14 sem a gabarito | `facf5817…ae9d` | ✅ |
| gabarito · texto | `a16087b5…7262` | ✅ |
| gabarito · faixa | `f9296bf4…be0a` | ✅ |
| gabarito · tipos | `7c84a4e7…f6e0` | ✅ |

- ⭐ **Seis de seis contra a origem viva.**
- 🔴 **E três dos seis mudaram desde 03/09 19:50** — funções, funções-sem-gabarito e
  gabarito·texto. **O §7 do `CLAUDE.md` está desatualizado e precisa ser remedido**, pela regra
  do próprio §7.

#### ⭐ O laço que fechou sozinho

- O gabarito dizia **295 constraints**; o destino deu **294**. A que falta é a
  **`legal_campos_campo_ck`** — exatamente a que a migration 29 removeu hoje às 16:04, quando
  o primeiro IPTU falhou na gravação. **A origem também tem 294 agora, e a impressão digital
  das duas é a mesma.** Nada se perdeu.

#### O que falta para o corte

- ⏳ **Os 6 segredos do Vault** — só o Gustavo tem os valores.
- ⏳ **Subir os 128 arquivos** (212.820.449 bytes, já no Mac) preservando o caminho.
- ⏳ **Senha do `worker_banco`** + `fly secrets set` nos dois apps.
- 🔴 **O último metro: selecionar o projeto no conector do Lovable.** Nunca testado por
  ninguém. **Testar antes num projeto Lovable descartável.**
- ⏳ **Trocar `VITE_SUPABASE_URL`, a chave publicável e o `project_id` do `config.toml`** —
  parte do agente do Lovable.
- 🔴 **Apagar o projeto de ensaio** (`nygydokpmwsiznoelbac`, `us-east-1`) — ele guarda uma
  cópia completa do financeiro, dos contratos e dos 16 hashes. **US$ 10/mês somem junto.**

