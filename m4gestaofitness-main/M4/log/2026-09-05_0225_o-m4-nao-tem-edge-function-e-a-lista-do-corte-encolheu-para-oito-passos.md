---
data: 2026-09-05 02:25 UTC
titulo: O M4 não tem edge function — e a lista do corte encolheu para oito passos
estado: MEDIDO nos dois bancos · lista de execução fechada, nada executado
---

Medições feitas para transformar o caminho oficial de ontem numa lista de fazer. Duas delas
encolhem o problema; duas apontam trabalho que ninguém tinha listado direito.

## ⭐ O M4 não tem NENHUMA edge function

| medida | resultado |
|---|---|
| pasta `supabase/functions/` no repo | **não existe** |
| `functions.invoke(` em `src/` | **zero** |
| `/functions/v1/` em `src/` | **zero** |
| edge functions em São Paulo | **zero** |

🔴 **Isso apaga um capítulo inteiro de risco.** A doc da Lovable dedica parágrafos ao que acontece
com edge functions e com os segredos delas na migração; para o M4, **nada disso se aplica**. O app
usa banco, auth e storage; os dois workers da Fly falam direto com o Postgres. A pergunta 4 do
e-mail ao suporte ficou sem objeto.

## O que falta de verdade, medido nos dois bancos

| coisa | Lovable Cloud | São Paulo | ação |
|---|---|---|---|
| segredos no Vault | **6**, todos legíveis | **0** | recadastrar |
| papel `worker_banco` | existe, **com login** | existe, **SEM login** | `alter role … with login password` |
| grants do `worker_banco` | 86 funções, 0 tabelas | **86 funções, 0 tabelas** ✅ | nada |
| arquivos de storage | 128 | 0 (buckets e policies ✅) | subir |

⭐ **O `worker_banco` chegou inteiro, menos a porta.** Os 86 grants de função vieram no dump; o que
o `pg_dump` não traz é o `LOGIN` e a senha. É um `alter role`, não um recadastro de permissões — e
era exatamente o tipo de coisa que se descobre no pior momento.

Os seis segredos: `care_webhook_base_url`, `care_webhook_secret`, `evo_secret_key_ari`,
`evo_secret_key_rdp`, `evo_secret_key_tai`, `worker_banco_senha`. ⚠️ **Os valores não foram lidos
nem transportados de propósito** — só o comprimento de cada um foi conferido, para provar que
existem e decifram. Recadastro é do Gustavo.

## A lista, na ordem

**Antes do corte — tudo reversível, produção intocada:**

- subir os 128 arquivos de storage preservando caminho (`care-photos/` 123, `legal-contratos/` 5)
- recadastrar os 6 segredos: `select vault.create_secret('VALOR','nome');`
- `alter role worker_banco with login password '…';`
- apontar `m4-worker-banco` e `m4-worker-leitor` para São Paulo (`fly secrets set`)

**O corte — um commit, revertível:**

- as **SEIS** linhas do `.env` (não três) e a linha do `supabase/config.toml`:
  `umwcyhvhtukgknhrvvee` → `mfksixaunpfmzbhfwqqq`
- conferir: login, as quatro telas, criar e ler registro, subir arquivo

**Depois, e nunca no mesmo dia:**

- `Pause Cloud` — reversível. Deixar dias. Se nada quebrar, o app não depende mais dele.
- `Remove Lovable Cloud` — irreversível. Só depois do Pause ter provado.

🔴 **A regra da janela:** entre o corte e o `Remove`, **ninguém pede mudança de banco ao agente da
Lovable**. O projeto ainda consta «com Cloud», então migration que o agente rodar vai para o banco
velho enquanto o app lê o novo.

## Pendências

- ⏳ Decisão do Gustavo sobre quando cortar.
- ⏳ Apagar o ensaio `nygydokpmwsiznoelbac` depois do corte.
- ⏳ Resposta do suporte — as perguntas 1 e 4 já estão respondidas por outra via; sobram a 2
  (janela de arrependimento) e a 5 (retenção do export).
- ⏳ O runbook de 04/09 continua precisando de sucessor.

