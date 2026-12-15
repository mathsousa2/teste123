---
data: 2026-09-05 11:50 UTC
titulo: O pg_cron não veio — mas estava vazio; e o webhook aponta para o app, não para o banco
estado: MEDIDO · SQL dos 6 segredos escrito e pronto para preencher, NÃO executado
---

Antes de escrever o SQL dos segredos, conferi duas coisas que ninguém tinha olhado: **o que cada
segredo realmente aponta** e **quais extensões o banco novo tem**. As duas deram assunto.

## As extensões: uma a menos, e felizmente vazia

| extensão | Cloud | São Paulo |
|---|---|---|
| `pg_net` | 0.20.3 | 0.20.4 ✅ |
| `pg_stat_statements`, `pgcrypto`, `plpgsql`, `supabase_vault`, `uuid-ossp` | ✅ | ✅ (mesmas versões) |
| **`pg_cron` 1.6.4** | **presente** | 🔴 **ausente** |

⭐ **Mas `cron.job` está VAZIO no Cloud, e nenhuma das 135 funções menciona `cron.`.** A extensão
está instalada e nunca foi usada. **Não há job para migrar e nada para consertar.**

⚠️ Fica o registro para quem vier depois: **se algum dia o M4 quiser job agendado no banco, o
`pg_cron` precisa ser ligado à mão em São Paulo.** Não vem no dump — extensão é configuração de
instância, não conteúdo de schema. Descobrir isso no dia em que o primeiro job não rodar seria caro.

## O `care_webhook_base_url` NÃO é a URL do Supabase

O nome e a descrição («stable project URL») davam a entender que era a URL do projeto — e nesse
caso teria de ser **trocada** na migração, não copiada. Fui ler o gatilho:

```
v_url := v_base || '/api/public/care-notify-machine-stopped';
PERFORM net.http_post(url := v_url, ...)
```

⭐ **É endpoint do APP, não do banco.** O valor tem 30 caracteres, exatamente o comprimento de
`https://m4gestaofitness.com.br`. Ou seja: **copia igual, não muda.** Se eu tivesse assumido pelo
nome, teria mandado trocar por `https://mfksixaunpfmzbhfwqqq.supabase.co` e o webhook de máquina
parada bateria num endereço que não existe — e ainda por cima **em silêncio**, porque o gatilho tem
`EXCEPTION WHEN OTHERS` de propósito, para nunca bloquear a mudança de status.

⚠️ **A dependência real que isso revela:** esse gatilho chama uma *server function* do app
(`/api/public/...`), que é hospedagem Lovable. Migrar o banco não mexe nisso — **mas mudar a
hospedagem do front um dia mexeria.**

## Estado conferido hoje de manhã

```
São Paulo: 128 arquivos ✅ · 0 segredos · worker_banco sem login · 3 linhas em evo_credentials
```

## O que ficou pronto

`~/Downloads/Contratos/backup-supabase/segredos-vault-sp.sql` — bloco único, em transação, com:

- os **3 achados por nome** criados direto, com a descrição original preservada palavra por palavra
- os **3 do EVO** no formato `update … set secret_id = vault.create_secret(…)`, que cria e aponta no
  mesmo ato
- o `alter role worker_banco with login password …`, que usa **a mesma senha** do segredo
  `worker_banco_senha` — por isso está no mesmo bloco, e não solto
- uma consulta de conferência no fim, que tem de dar **6, 3, 3 e true**

⭐ **Os valores entram com `$s$…$s$`, não com aspas simples:** uma chave que contenha `'` quebraria
um `'…'` e daria erro de sintaxe no meio de uma transação — ou, pior, passaria com o valor truncado.

⚠️ **Nenhum valor de segredo foi lido nesta sessão.** Só nome, id, descrição e comprimento.

## Pendências

- ⏳ Gustavo preencher os seis valores e rodar o bloco.
- ⏳ `fly secrets set` nos dois workers.
- ⏳ O corte: seis linhas do `.env` e uma do `supabase/config.toml`.
- ⏳ Teto de gasto desligado desde ontem; ensaio `nygydokpmwsiznoelbac` ainda de pé a $10/mês.

