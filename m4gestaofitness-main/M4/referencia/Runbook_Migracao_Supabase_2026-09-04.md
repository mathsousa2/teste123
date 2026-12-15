---
tipo: referencia
area: infra
---

# Runbook — migrar o M4 do Lovable Cloud para um Supabase do Gustavo

**04/09/2026.** Substitui as fases 0 a 3 do `Plano_Retomar_Supabase_2026-09-03.md`, que foi
escrito antes de o botão oficial de export ser descoberto. **Tudo aqui é medido no banco vivo
ou lido dentro do arquivo do dump**, salvo onde está marcado como não conferido.

**Resposta curta: sim, é possível.** O caminho é oficial dos dois lados — Lovable exporta,
Supabase restaura — e o único trecho sem rede é o `Remove Lovable Cloud`, que é irreversível.

---

## 0. O que já está no bolso

| | |
|---|---|
| arquivo | `~/Downloads/Contratos/backup-supabase/export-oficial-2026-09-03/m4gestaofitness_260903.backup` |
| formato | PostgreSQL **custom dump v1.16**, compressão **ZSTD**, 10.276.598 bytes |
| origem | PostgreSQL **17.6.1.127**, **US West (Oregon)**, carimbo interno 03/09 19:38:54 UTC |
| sha256 | `55117f002ddfe104acf2914b31a1333bd73a8b190f7e78dd2c75efc3082a6764` |
| traz | **10 schemas**, 82 `COPY public.*`, 23 `COPY auth.*` (com `auth.users`: **16 linhas, 12 hashes bcrypt**), 8 `COPY storage.*`, `vault`, `cron`, `drizzle` |

⚠️ **Ele envelhece.** Um export a cada 24 h. **O da véspera do corte é o que vale**; este é o
ensaio.

---

## 1. As três coisas que o dump NÃO traz, e que ninguém descobre lendo o arquivo

### 1.1 🔴 Os papéis. Nenhum.

`pg_dump` não exporta `CREATE ROLE` — só `pg_dumpall --roles-only` faz isso, e o Lovable não
dá acesso a ele. **Conferido: zero `create role` e zero `alter role` dentro do arquivo.**

Mas o dump **cita** papéis em GRANT, e se o papel não existir no destino a linha falha:

| papel | quantas linhas do dump o citam | existe num Supabase novo? |
|---|---|---|
| `sandbox_exec` | **121** | 🔴 **não** — é papel do Lovable Cloud |
| `dashboard_user` | 90 | ✅ sim |
| **`worker_banco`** | **28** | 🔴 **não** — é nosso |
| `supabase_etl_admin` | 1 | ✅ sim |
| `anon` · `authenticated` · `service_role` · `postgres` | muitas | ✅ sim |

⭐ **`worker_banco` é o único papel customizado do M4** — conferido no `pg_roles`, 17 papéis
não-`pg_`, e só ele é nosso. 🔴 **E não basta o nome existir: há funções com
`session_user = 'worker_banco'` escrito dentro do corpo.** Papel com outro nome não serve.

**Portanto, antes de restaurar, no projeto novo:**

```sql
create role worker_banco login password 'SENHA_NOVA_HEX';
create role sandbox_exec nologin;   -- só para as 121 linhas não falharem
```

⚠️ **A senha nova é hex** (`openssl rand -hex 32`) — ela vai dentro de uma URL, e `/ + @ : ? #`
quebram a URL. É a mesma regra do `Runbook_Girar_Senha_worker_banco.md`.

### 1.2 🔴 Os arquivos do Storage — 126 arquivos, 203 MB

O dump traz **as 126 linhas de metadados** em `storage.objects` e **nenhum byte de conteúdo**.

| bucket | arquivos | como sai |
|---|---|---|
| `care-photos` | **123** | 🔴 **A tela do Lovable não desce pasta** — testado em 04/09: seleciona 5 pastas, diz "5 items selected", baixa **0 arquivos**. E a estrutura tem 3 níveis (`care-photos/machines/<uuid>/<arquivo>`). Caminho: `createSignedUrls` pela sessão do app, como o `PatioFotos.tsx` já faz |
| `legal-contratos` | **3** | Botão de baixar já existe em `/legal/contratos`. ⭐ E são os originais que o Gustavo subiu — ele já os tem |
| `financiamentos` | 0 | — |

🔴 **Subir com o MESMO caminho.** As tabelas guardam `storage_path`; caminho diferente quebra o
link dos contratos.

### 1.3 🔴 Os 6 segredos do Vault

`vault.secrets` vem no dump **cifrada com a chave do projeto antigo**, que não vai junto.
**Recadastrar à mão**, pela tela que já existe:
`care_webhook_base_url` · `care_webhook_secret` · `evo_secret_key_ari` · `evo_secret_key_rdp` ·
`evo_secret_key_tai` · `worker_banco_senha`.

⭐ `evo_credentials` foi conferida e **não guarda segredo** — só um `secret_id`.

---

## 2. O que mais não sobrevive, e não é do banco

- 🔴 **OAuth do Google — 6 dos 16 usuários.** A documentação do Lovable é explícita:
  *"Managed OAuth configuration and automatic token refresh are only available when the backend
  runs on the built-in backend (Cloud)"*. **Num Supabase próprio: criar cliente próprio no
  Google Cloud Console** (`client_id` / `client_secret`), cadastrar no Auth e registrar as URLs
  de redirect novas. **Sem isso, 6 pessoas não entram — e 3 delas não têm identidade `email`
  nenhuma** para cair no "esqueci minha senha".
- **Edge functions:** o código está no repositório. `supabase functions deploy`, e os segredos
  delas entram à mão.
- **As URLs dos dois workers da Fly** — `m4-worker-banco` (pooler `6543`) e `m4-worker-leitor`
  (direto `5432`). Host novo, senha nova.

---

## 3. Preparar (nada em produção muda)

1. **Criar o projeto Supabase** na conta do Gustavo. **Região São Paulo (`sa-east-1`)** —
   ⭐ o banco de hoje está em **Oregon**, então isso *reduz* latência para as unidades e para a
   Fly em `gru`. **Plano pago**: backup diário e *point-in-time recovery* são pagos, e a falta
   disso foi o que começou tudo. Guardar a senha do `postgres`.
2. **Cliente PostgreSQL 17+ no Mac.** 🔴 **O `pg_restore` 16 recusa o arquivo:**
   `unsupported version (1.16) in file header` — medido. `brew install libpq`, pôr no PATH, e
   conferir `pg_restore --version` ≥ 17.
3. **Abrir o dump em duas metades legíveis** — assim dá para ler antes de aplicar:
   ```
   pg_restore -l  m4gestaofitness_260903.backup > toc.txt
   pg_restore --schema-only --no-owner --schema=public -f 01_esquema.sql  m4gestaofitness_260903.backup
   pg_restore --data-only   --no-owner -f 02_dados.sql m4gestaofitness_260903.backup
   ```
   ⚠️ **Não usar `--no-privileges`.** Ele apaga os GRANT — e os GRANT **são** a parede: as 15
   `legal_worker_*` fechadas para `anon` são exatamente isso.
4. **Ligar as extensões** que o dump usa: `pgcrypto`, `pg_net`, `pg_cron`,
   `supabase_vault`, `pg_stat_statements`.
5. **Criar os dois papéis** do §1.1.

---

## 4. 🔴 O ensaio — num projeto descartável, não no definitivo

**Este é o passo que o plano antigo não tinha e é o que separa migração de aposta.**

O ponto delicado é o schema **`auth`**: num Supabase novo ele **já existe**, com tabelas. O
`CREATE TABLE auth.users` do dump vai falhar com *already exists*. O caminho documentado pela
Supabase é **estrutura só do `public`; `auth` e `storage` só com dados**, e com os gatilhos
desligados durante a carga:

```
SET session_replication_role = replica;
```

⭐ **Isso não é preciosismo:** a documentação da Supabase diz que serve *"to prevent columns
from being double encrypted"*. Com os gatilhos ligados, os hashes de senha podem ser
re-cifrados na entrada — e aí os 12 logins que sobreviveram no dump morrem no restore.

**Restaurar, contar os erros, ajustar, repetir — até o ensaio sair limpo.** Só então o
definitivo.

### A conferência, contra números que já existem

| eixo | esperado |
|---|---|
| tabelas em `public` | **82** |
| linhas | **111.667** |
| enums próprios | **9** |
| constraints | **295** |
| índices | **212** (100 avulsos + 112 de constraint) |
| funções | **135** |
| triggers de usuário | **33** |
| RLS ligado | **82 tabelas** |
| policies | **159** |
| usuários em `auth.users` | **16**, sendo **12 com hash** |
| **`legal_worker_*` alcançáveis por `anon`** | 🔴 **0** |
| as 7 impressões digitais do `CLAUDE.md` §7 | **todas idênticas** |

⭐ **O §7 é o melhor instrumento que existe aqui** — policies, funções, gabarito em três eixos.
🔴 **Copie a consulta, não só o número:** a receita é `E'\n'` com `order by proname`. Com
receita diferente o md5 muda sem nada ter mudado — errei exatamente assim hoje de manhã.

**E a prova nos dois sentidos, obrigatória:** duas contas de verdade, uma que pode e uma que
não pode, nas telas do Legal e do Care.

---

## 5. A janela de corte — a ordem importa, e ela tem um ponto sem volta

1. **Export novo** no Lovable (o de 03/09 já envelheceu; um a cada 24 h).
2. **🔴 Baixar o arquivo para o Mac.** *"Once Cloud has been disabled, you will no longer be
   able to download your exports."* — **o export mora dentro do Cloud e morre com ele.**
3. Restaurar no projeto definitivo, pelo roteiro que o ensaio validou.
4. Subir os **126 arquivos**, mesmo caminho.
5. **Vault** (6 segredos) e **OAuth do Google**.
6. `worker_banco` com a senha nova + `fly secrets set` nos dois apps.
7. **Conferir tudo** pelo quadro do §4, com o M4 ainda rodando no Cloud.
8. 🔴 **`Remove Lovable Cloud`** — *"Permanently remove this project's Cloud instance"*, dois
   *checkboxes* e o nome do projeto digitado. **Ponto sem volta.**
9. **"Already have a Supabase project? Connect it here"** → autorizar, escolher organização e
   projeto.
10. `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` e
    `project_id` do `supabase/config.toml`.
11. Publicar, e testar login das duas contas antes de avisar qualquer pessoa.

---

## 6. ⚠️ O que continua sem resposta, e é o que precisa ir ao suporte antes do passo 8

- 🔴 **O "Connect it here" existe sem remover o Cloud antes?** Três fontes fazem na ordem
  «remove, depois conecta» — o guia do bworlds, o tutorial do Caldeira, e a minha medição de
  04/09 de que **com o Cloud ativo não há esse link na tela**. **Nenhuma delas prova que é
  impossível antes.** Se for mesmo obrigatório, existe uma **janela com o M4 sem backend
  nenhum**, e ela precisa ser combinada, não descoberta.
- **Qual é a política de backup e retenção do Lovable Cloud hoje?** ⭐ **Vale perguntar mesmo
  que a migração nunca aconteça** — hoje ninguém sabe a resposta.
- **O que acontece com as features de IA do Lovable** (`LOVABLE_API_KEY`) num backend externo.
- **Dá para apontar o build para um Supabase da minha conta** — que é pergunta diferente de
  «transferir a posse do projeto».

---

## 7. Uma decisão separada, que o tutorial do Caldeira levantou

**Sair do Cloud e sair da hospedagem do Lovable são duas coisas.** Este runbook troca **só o
banco** e mantém o app no build do Lovable. Levar o front para fora (via GitHub, que já está
sincronizado) é decisão à parte, e **não precisa ser tomada junto.**

⭐ **Um passo do vídeo vale de graça agora:** garantir que a **sincronia com o GitHub** está
viva e em dia. Depois de sair do Cloud, o código é a única coisa que continua inteira do
Gustavo. ⏳ **O clone em `~/Downloads/m4-repo` está atrasado** — as migrations `0024`–`0027`
estão no banco e não nele.

