# Inventário dos dois destinos — FONTE × ENSAIO × DEFINITIVO

**Medido em 2026-09-05, somente leitura.** Nenhuma escrita, nenhum DDL, nenhum valor de segredo
lido. A coluna FONTE é a medição do Lovable Cloud trazida para comparação; ENSAIO e DEFINITIVO
foram medidos agora, item por item, com as mesmas consultas.

| | **A — ENSAIO** | **B — DEFINITIVO** |
|---|---|---|
| ref | `nygydokpmwsiznoelbac` | `mfksixaunpfmzbhfwqqq` |
| nome | medeirosmoreiragustavo's Project | M4 Gestao Fitness |
| região | `us-east-1` | **`sa-east-1`** |
| criado | 2026-08-21 23:07Z | 2026-09-05 01:13Z |
| status | ACTIVE_HEALTHY | ACTIVE_HEALTHY |
| Postgres | 17.6.1.155 | 17.6.1.166 |

> ⭐ **O DEFINITIVO não está vazio.** Está restaurado, e está mais completo que o ensaio em
> todos os eixos que importam.

---

## A tabela, item por item

| # | item | FONTE | ENSAIO | DEFINITIVO |
|---|---|---|---|---|
| 1 | tabelas em `public` | 82 | **82** ✅ | **82** ✅ |
| 1 | linhas em `public` (`n_live_tup`) | 111.881 | 111.667 | **111.777** |
| 1 | 8 maiores por `count(*)` | — | batem com `n_live_tup` ✅ | batem com `n_live_tup` ✅ |
| 2 | tabelas com RLS / sem RLS | 82 / 0 | **82 / 0** ✅ | **82 / 0** ✅ |
| 2 | policies em `public` | 159 | **159** ✅ | **159** ✅ |
| 3 | funções em `public` | 135 | **135** ✅ | **135** ✅ |
| 3 | delas SECURITY DEFINER | 124 | **124** ✅ | **124** ✅ |
| 4 | triggers em `public` | 33 | **33** ✅ | **33** ✅ |
| 4 | **trigger de usuário em `auth.users`** | **1** (`on_auth_user_created`) | **0** ⚠️ | **0** ⚠️ |
| 5 | constraints totais | 294 | 295 ⚠️ | **294** ✅ |
| 5 | └ `p` / `f` / `u` / `c` | 81 / 97 / 31 / 85 | 81 / 97 / 31 / **86** | 81 / 97 / 31 / **85** ✅ |
| 5 | índices | 212 | **212** ✅ | **212** ✅ |
| 6 | extensões instaladas | **7** | 6 ⚠️ | 6 ⚠️ |
| 6 | └ quais | pg_cron, pg_net, pgcrypto, supabase_vault, uuid-ossp, pg_stat_statements, plpgsql | as 6, **sem `pg_cron`** | as 6, **sem `pg_cron`** |
| 7 | enums próprios de `public` | 9 | **9** ✅ | **9** ✅ |
| 7 | views | 1 | **1** (`legal_paginas_contagem`) ✅ | **1** ✅ |
| 7 | sequences | 6 | **6** ✅ | **6** ✅ |
| 8 | `cron.job` | 0 jobs | extensão ausente → relação não existe | extensão ausente → relação não existe |
| 9 | buckets | 5 | **3** | **3** |
| 9 | └ quais | — | care-photos (20 MB), financiamentos (s/ limite), legal-contratos (100 MB) — todos privados | **idênticos** ✅ |
| 9 | objetos no storage | 130 / 223 MB | **0 / 0 bytes** ⚠️ | **128 / 212.820.449 bytes** ⭐ |
| 9 | └ por bucket | — | nenhum | care-photos **123** (61.036.550) · legal-contratos **5** (151.783.899) |
| 9 | policies no schema `storage` | — | 9 | 9 |
| 10 | `auth.users` | 16 | **16** ✅ | **16** ✅ |
| 10 | `encrypted_password` não nulo | 15 | **15** ✅ | **15** ✅ |
| 10 | └ hash de verdade (não vazio) | — | 12 | 12 |
| 10 | identidades | 19 | **19** ✅ | **19** ✅ |
| 10 | └ por provedor | 13 email · 6 google | **13 · 6** ✅ | **13 · 6** ✅ |
| 11 | segredos no Vault | **6** | **0** ⚠️ | **2** ⚠️ |
| 11 | └ quais (só nomes) | care_webhook_base_url, care_webhook_secret, evo_secret_key_ari, evo_secret_key_rdp, evo_secret_key_tai, worker_banco_senha | nenhum | `care_webhook_base_url`, `worker_banco_senha` |
| 12 | papel `worker_banco` | existe, **com login** | existe, **SEM login** ⚠️ | existe, **com login** ⭐ |
| 12 | └ grants de função | 86 | 86 | **86** ✅ |
| 13 | `schema_migrations` | 107 | 4 | 4 |
| 14 | edge functions | 0 | **0** ✅ | **0** ✅ |
| 15 | tamanho do banco | 138 MB | 133 MB | 134 MB |
| 16 | advisors **security** | — | 164 (160 WARN · 4 INFO) | **164 (160 WARN · 4 INFO)** — idêntico |
| 16 | advisors **performance** | — | 297 (190 WARN · 107 INFO) | 288 (190 WARN · 98 INFO) |

### Conferências extras que fecham o quadro

| eixo | ENSAIO | DEFINITIVO |
|---|---|---|
| FK de `public` → `auth.users` | 25 ✅ | **25** ✅ |
| perfis ligados a usuário real | 16 ✅ | **16** ✅ |
| `user_roles` órfãos | — | **0** ✅ |
| função `handle_new_user` existe | sim | **sim — mas órfã, sem trigger** 🔴 |
| `evo_credentials.secret_id` resolve no Vault | — | **não, nos 3** 🔴 |

---

## O que falta em cada um

### A — ENSAIO (`us-east-1`) — não vai virar o definitivo

- ⚠️ **Storage vazio: 0 de 128 arquivos.** Buckets e as 9 policies estão de pé, mas nenhum
  objeto foi subido — foi decisão registrada, não falha.
- ⚠️ **Vault vazio: 0 de 6 segredos.**
- ⚠️ **`worker_banco` existe mas SEM `LOGIN`.** Os 86 grants de função vieram no dump; o que o
  `pg_dump` não traz é a porta.
- ⚠️ **Uma constraint a mais que a fonte:** `legal_campos_campo_ck` (86 checks contra 85). É
  dump velho — a fonte já removeu essa check. **O DEFINITIVO está certo, o ensaio é que está
  atrasado.**
- ⚠️ **Dados defasados:** 111.667 linhas contra 111.777 do definitivo e 111.881 da fonte.
- 🔴 **Guarda uma cópia completa do financeiro, dos contratos e dos 16 usuários com hash.**
  Como não vira o definitivo (região não se muda), **é para apagar depois do corte.** Cópia
  esquecida de tudo é exposição.

### B — DEFINITIVO (`sa-east-1`) — o que falta para o corte de hoje

**Estrutura: fechada.** 82 tabelas, 159 policies, 135 funções (124 SECDEF), 33 triggers, 294
constraints com os quatro tipos exatos, 212 índices, 9 enums, 1 view, 6 sequences, 25 FKs para
`auth.users`, 16 usuários / 19 identidades / 15 com senha. **Não há um número fora do lugar.**

**Storage: fechado.** ⭐ 128 arquivos e **212.820.449 bytes** — o mesmo total que foi conferido
byte a byte na origem. Os 123 do `care-photos` e os 5 do `legal-contratos`, com os caminhos
preservados.

Falta isto, e são quatro coisas:

1. 🔴 **O trigger `on_auth_user_created` em `auth.users` não existe.** A função
   `handle_new_user` está lá, íntegra e **órfã**: nada a dispara. O `pg_dump` do `public` não
   carrega objeto que mora no schema `auth`. **Consequência:** depois do corte, quem se
   cadastrar não ganha linha em `profiles` — e cai junto a cadeia inteira do convite do Care
   (`handle_new_user` → `profiles` → `care_finalize_invite` → `tg_care_finalize_invite`).
   Os 16 usuários que já existem têm perfil e não são afetados; **o defeito só aparece no 17º.**
   ⚠️ **E é um ponto cego do ensaio:** a medição de 00:25 viu «nenhum trigger de usuário em
   `auth.users`» e leu isso como boa notícia (nada mexe em senha). Era também a prova de que o
   trigger não tinha vindo — e ninguém ligou os dois lados.

2. 🔴 **As 3 chaves do EVO estão apontando para o vazio — medido, não suposto.** Os três
   `evo_credentials.secret_id` vieram no dump com os UUIDs do Cloud, e **nenhum dos três
   resolve** em `vault.secrets` de São Paulo. `evo_secret_key()` faz join por UUID: hoje ela
   devolve **NULL** e a integração do EVO para **sem erro nenhum**. Recadastrar pelo nome, ou
   pelo botão *Add new secret*, **não conserta** — gera UUID novo e o join continua achando
   nada. As duas formas que funcionam: resalvar a credencial pela tela de admin do M4 (a
   `evo_save_credential()` cria o segredo e grava o vínculo no mesmo ato), ou o `update` que
   cria e aponta junto.

3. ⚠️ **`care_webhook_secret` ainda não existe** (2 de 6 segredos no Vault). É o único dos seis
   que precisa **casar com o app** — o endpoint compara com `process.env.CARE_WEBHOOK_SECRET`.
   Gera-se valor novo e põe-se **nos dois lados ao mesmo tempo**, e trocá-lo **exige publish**.
   Os outros dois que faltam são as chaves do EVO do item 2.

4. ⚠️ **A fonte continua viva e o destino é de uma foto.** 111.777 contra 111.881 — **104 linhas
   a mais na origem** desde o restore. O `legal-contratos` já cresceu de 3 para 5 PDFs num dia
   sem ninguém notar. **Recarga incremental na hora do corte, ou a perda é aceita de olho
   aberto.**

### O que parece falta e não é

- ⭐ **`pg_cron` ausente nos dois não é defeito.** A fonte tem a extensão com **0 jobs** — nada a
  migrar. E a ausência virou ferramenta: é o discriminador da trava que se recusa a rodar no
  banco errado, a mesma que já impediu um acidente em produção hoje de manhã.
- ⭐ **`cron.job` não existir é consequência disso**, não um segundo problema.
- ⭐ **Buckets 3 contra 5 é o esperado.** Os 3 migráveis estão todos lá, com os limites certos —
  inclusive os **100 MB** do `legal-contratos`, sem os quais o PDF de 90 MB seria recusado. O que
  ficou para trás inclui o bucket do próprio export, que por definição não vai junto. **Os 128
  arquivos que importam batem byte a byte.**
- ⭐ **0 edge functions nos dois é igualdade com a fonte**, que também tem 0. O M4 não usa
  nenhuma.
- **4 migrations contra 107** é o histórico da Lovable contra as 4 migrations do corte
  (`m4_papeis_e_extensoes`, `m4_fks_para_auth_users`, `m4_storage_buckets_e_policies`,
  `m4_fecha_anon_e_authenticated`). O histórico não é replicável e **não bloqueia nada.**
- **Advisors idênticos nos dois** (164 de segurança, 160 WARN). O perfil é o da fonte, herdado
  com o schema: 104 funções SECURITY DEFINER executáveis por `authenticated`, 55 por `anon`,
  4 tabelas com RLS e sem policy. **Não é regressão do restore** — mas note que a migration
  `m4_fecha_anon_e_authenticated` **não mudou esse número**: `anon` ainda executa 64 funções e
  `authenticated`, 114, iguais ao ensaio.
- **133/134 MB contra 138 MB** é diferença de bloat e estatística, não de conteúdo: as 8 maiores
  tabelas conferem por `count(*)`.
