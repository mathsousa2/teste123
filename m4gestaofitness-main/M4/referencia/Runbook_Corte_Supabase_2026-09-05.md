---
data: 2026-09-05 13:40 UTC
titulo: Runbook do corte — Lovable Cloud → Supabase de São Paulo
estado: PRONTO PARA EXECUTAR · sucede o Runbook_Migracao_Supabase_2026-09-04
area: infra
tipo: referencia
---

Sucessor do runbook de 04/09, que foi escrito em cima de «remover o Cloud, depois conectar» — e
esse **não é o caminho oficial**. O corte é uma troca de sete valores, e é **revertível**.

# A ideia em uma frase

O app aponta para o banco por **variáveis de ambiente**. Trocar essas variáveis é o corte. O
Lovable Cloud continua de pé, intocado, atrás — por isso a volta atrás leva minutos.

⭐ **O `Remove Lovable Cloud` NÃO faz parte deste runbook.** Ele vem dias depois, quando o novo
banco tiver provado o seu tempo. Enquanto ele não for executado, nada aqui é irreversível.

---

# Antes do dia

## Ter em mãos

| o quê | onde estava |
|---|---|
| senha hex do `worker_banco` (48 caracteres) | gerada em 05/09, guardada pelo Gustavo |
| `service_role` key de São Paulo | Supabase → Project Settings → API Keys → legacy |
| `publishable`/anon key de São Paulo | idem, chave `anon` |
| novo `care_webhook_secret` | gerar na hora: `openssl rand -hex 32` |

## A trava do export

O Lovable libera **um export a cada 24 horas**. O último foi **05/09 às 01:23 UTC**
(22:23 de 04/09 em São Paulo). O próximo só depois disso.

⭐ **Escolha um horário de pouco movimento administrativo.** As academias são 24h, mas o M4 é usado
para lançar, conferir e cadastrar — isso tem hora. Madrugada ou domingo cedo são os candidatos.

## Avisar as 16 pessoas

Uma frase basta: *«entre X e Y o M4 não deve receber lançamento nem upload; o que for feito nesse
intervalo pode se perder.»* Não é frescura: tudo o que entrar entre o export e o corte fica **só**
no banco antigo.

---

# O corte

## Fase 1 — parar de escrever

Combinado o horário, ninguém lança nada. **O relógio começa aqui.**

## Fase 2 — export novo

More → Cloud → Overview → Advanced settings → **Export project data** → Export → **Start export**.
Chega um e-mail quando ficar pronto; o arquivo vai para More → Cloud → **Storage**, num bucket
`database_export_DD_MM_YY`.

⚠️ **Baixe o arquivo ANTES de qualquer outra coisa.** Export não baixado é export perdido.

## Fase 3 — conferir o que baixou

```bash
shasum -a 256 ~/Downloads/<arquivo>.backup
ls -l ~/Downloads/<arquivo>.backup
```

Guarde os dois números no registro do dia. É a única cópia do estado exato do corte.

## Fase 4 — limpar São Paulo e restaurar

🔴 **A restauração apaga o que está lá.** É de propósito: a cópia atual é de 05/09 01:23 e tem de
sair inteira para dar lugar ao dado do dia.

⭐ **O que SOBREVIVE à limpeza do schema `public`,** e por isso não precisa ser refeito:

- o papel `worker_banco` e a **senha hex** (papel é do cluster, não do schema)
- os **segredos do Vault** (schema `vault`)
- os **128 arquivos de storage** (schema `storage` e o bucket)
- as extensões

**O que precisa ser refeito depois de restaurar** — as quatro migrations de cola que o `pg_dump`
não traz:

| migration | ainda necessária? |
|---|---|
| `m4_papeis_e_extensoes` | não — papéis e extensões sobrevivem |
| `m4_fks_para_auth_users` | **sim** |
| `m4_storage_buckets_e_policies` | não — vive em `storage` |
| 🔴 `m4_fecha_anon_e_authenticated` | **SIM, e é a mais importante** |

🔴 **A última é a que quase passou batido em 05/09.** Depois de restaurar, o
`ALTER DEFAULT PRIVILEGES` do Supabase concede EXECUTE em `public` a `anon` e `authenticated`
**para toda função nova** — e o `REVOKE ... FROM PUBLIC` que o `pg_dump` escreve não desfaz
concessão nominal. Sem reaplicá-la, **as 135 funções ficam abertas ao navegador**, inclusive as 15
`legal_worker_*`. Os outros oito eixos do arame dão certo mesmo assim.

## Fase 5 — o aceite, antes de trocar qualquer variável

Rode **as mesmas consultas nos dois bancos** e compare linha a linha. Remeça a origem no dia —
os valores abaixo são de 05/09 e mudam se alguma migration entrar antes do corte.

| eixo | valor em 05/09 |
|---|---|
| policies `legal%` | 23 · `c3cfb4422bf0c14078214d8d9ab68964` |
| funções `legal_worker_*` | 15 · `75aeec1318acd98ceb997be9f4a19ead` |
| as 14 sem a gabarito | `facf5817dc1525f5109df7f1db9dae9d` |
| 🔴 `legal_worker_*` alcançáveis por `anon` **ou** `authenticated` | **0** |
| gabarito · texto / faixa / tipos | `a16087b5…` / `f9296bf4…` / `7c84a4e7…` |
| constraints de `public` | 294 · `a09a619b0048cbc5283b79c6b832eb9c` |
| 🔴 funções por `anon` / `authenticated` | **64 / 114** de 135 |
| tabelas `legal%` | 12, todas com RLS |

As consultas estão no **§7 do `CLAUDE.md`**.

## Fase 6 — delta de storage

```sql
-- no Cloud
select bucket_id, count(*) filter (where created_at > '<hora do export anterior>')
  from storage.objects group by bucket_id;
```

Se der zero, nada a fazer. Se aparecer arquivo novo, baixe e suba com
`subir-storage-sp.sh`. ⭐ **Em 05/09 deu zero** — o storage do M4 muda pouco.

## Fase 7 — a troca, os SETE valores

**No código** (`.env` e `supabase/config.toml`), 7 linhas:

```
supabase/config.toml   project_id = "mfksixaunpfmzbhfwqqq"

.env  SUPABASE_PROJECT_ID        = "mfksixaunpfmzbhfwqqq"
      SUPABASE_URL               = "https://mfksixaunpfmzbhfwqqq.supabase.co"
      SUPABASE_PUBLISHABLE_KEY   = <anon de São Paulo>
      VITE_SUPABASE_PROJECT_ID       = "mfksixaunpfmzbhfwqqq"
      VITE_SUPABASE_URL              = "https://mfksixaunpfmzbhfwqqq.supabase.co"
      VITE_SUPABASE_PUBLISHABLE_KEY  = <anon de São Paulo>
```

🔴 **E o sétimo, que não está no `.env`:** `SUPABASE_SERVICE_ROLE_KEY`, usado por **18 arquivos**
via `client.server.ts`. Hoje é o Lovable Cloud que o injeta sozinho. Tem de passar a valer a chave
de São Paulo, cadastrada em More → Cloud → **Secrets**.

⚠️ **Sem ele, o navegador fala com São Paulo e o servidor continua no banco antigo** — metade do
app em cada banco, sem erro visível.

**Nos dois robôs da Fly**, ao mesmo tempo:

```bash
fly secrets set -a m4-worker-banco \
  DATABASE_URL="postgresql://worker_banco:<SENHA_HEX>@db.mfksixaunpfmzbhfwqqq.supabase.co:5432/postgres"

fly secrets set -a m4-worker-leitor \
  DATABASE_URL="postgresql://worker_banco:<SENHA_HEX>@db.mfksixaunpfmzbhfwqqq.supabase.co:5432/postgres" \
  PGHOST="db.mfksixaunpfmzbhfwqqq.supabase.co" PGPORT="5432" \
  PGUSER="worker_banco" PGPASSWORD="<SENHA_HEX>" PGDATABASE="postgres"
```

⚠️ Se o robô não conectar, o plano B é uma linha: host
`aws-0-sa-east-1.pooler.supabase.com`, usuário `worker_banco.mfksixaunpfmzbhfwqqq`. A conexão direta
do Supabase só atende por IPv6.

**O webhook, nos dois lados no mesmo minuto:**

```sql
-- em São Paulo
select vault.create_secret('<NOVO_SEGREDO>', 'care_webhook_secret',
  'Shared secret for care webhook triggers to authenticate against /api/public/*');
```

e o mesmo valor em `CARE_WEBHOOK_SECRET`, nos Secrets do Lovable.
⚠️ **Trocar segredo lá exige `publish`** para valer no app ao vivo — o próprio painel avisa.

## Fase 8 — publicar e conferir

Publish. Depois, com o app no ar:

- entrar com senha real
- as quatro telas carregam
- abrir um PDF do Legal (prova storage + URL assinada)
- criar e ler um registro
- `fly logs -a m4-worker-banco` — o robô conectou?
- no Supabase, Reports → o gráfico de requisições sai do zero

## Fase 9 — depois, sem pressa

- resalvar as **3 chaves do EVO** pela tela de admin (a `evo_save_credential()` grava cofre e
  vínculo sozinha)
- liberar as 16 pessoas

---

# 🔴 A volta atrás

**Enquanto o Cloud não for removido, a volta é trivial** — é o que torna este corte diferente de
tudo o que discutimos antes:

1. `git revert` do commit das 7 linhas (ou reeditar `.env` e `config.toml` com os valores antigos)
2. `SUPABASE_SERVICE_ROLE_KEY` de volta ao que era, ou removido para o Cloud voltar a injetar
3. `fly secrets set` com o `DATABASE_URL` antigo nos dois robôs
4. `CARE_WEBHOOK_SECRET` de volta
5. publish

**O que se perde na volta:** o que tiver sido lançado em São Paulo entre o corte e a desistência.
Por isso a Fase 8 é curta e decisiva — se algo estiver errado, volta rápido, com pouco dado no meio.

---

# Depois, e só depois

- ⏳ Deixar o M4 rodando em São Paulo por alguns dias.
- ⏳ **`Pause Cloud`** — reversível. Se nada quebrar, prova que o app não depende mais dele.
- ⏳ **`Remove Lovable Cloud`** — irreversível, e só aqui. ⚠️ **Baixe os exports do bucket antes**:
  eles somem com o Cloud.
- ⏳ Apagar o projeto de ensaio `nygydokpmwsiznoelbac` ($10/mês, guarda cópia de financeiro,
  contratos e 12 hashes de senha).
- ⏳ Decidir o **teto de gasto**: desligado desde 05/09. Religar derruba o limite de upload para
  50 MB e contrato novo acima disso passa a ser recusado.

