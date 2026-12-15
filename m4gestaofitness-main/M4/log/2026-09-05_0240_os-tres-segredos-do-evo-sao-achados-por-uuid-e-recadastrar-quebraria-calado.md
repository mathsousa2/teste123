---
data: 2026-09-05 02:40 UTC
titulo: Os três segredos do EVO são achados por UUID — recadastrar quebraria calado
estado: MEDIDO · script de storage escrito e conferido, NÃO executado · nada de segredo foi lido
---

Fui preparar os dois passos que o Gustavo pediu e o segundo tinha uma armadilha que eu ia mandar
ele pisar.

## 🔴 Metade dos segredos não é achada por nome

Eu tinha escrito «recadastrar os 6 com `vault.create_secret`». Está certo para **três** e
**quebraria calado** para os outros três.

| segredo | quem lê | como acha |
|---|---|---|
| `care_webhook_base_url` | `tg_care_machine_notify_stopped` | **por nome** ✅ |
| `care_webhook_secret` | `tg_care_machine_notify_stopped` | **por nome** ✅ |
| `worker_banco_senha` | **ninguém** — está guardado para consulta | nome é irrelevante ✅ |
| `evo_secret_key_ari` | `evo_secret_key()` | 🔴 **por UUID** |
| `evo_secret_key_rdp` | `evo_secret_key()` | 🔴 **por UUID** |
| `evo_secret_key_tai` | `evo_secret_key()` | 🔴 **por UUID** |

A `evo_secret_key()` faz `join vault.decrypted_secrets ds on ds.id = c.secret_id`, e o
`c.secret_id` mora em `public.evo_credentials`. **Esse UUID veio no dump e já está em São Paulo,
apontando para os ids do Cloud:**

```
ari → a6ae0b4d-8e55-4c91-afe9-a78e2898a7be
rdp → 3ec7f04d-a946-4a83-afb4-58df68961dcc
tai → 148b8b7d-fa06-4443-a9a0-eb252cc9aaef
```

`vault.create_secret` gera **UUID novo**. Recadastrar pelo nome, ou pelo botão *Add new secret* do
painel, deixaria os três segredos existindo e o join achando nada: **`evo_secret_key()` devolveria
NULL e a integração do EVO pararia sem erro nenhum.** O tipo de defeito que só aparece quando
alguém repara que os dados do EVO pararam de entrar.

⭐ **A forma que não erra é uma instrução só, que cria e aponta no mesmo ato:**

```sql
update public.evo_credentials
   set secret_id = vault.create_secret('CHAVE','evo_secret_key_ari','Secret Key do EVO — ari')
 where unit_id = 'ari';
```

⭐ **E existe a forma sem SQL nenhum:** depois do corte, resalvar a credencial do EVO pela própria
tela de admin do M4. A `evo_save_credential()` cria o segredo e grava o `secret_id` sozinha — é
exatamente para isso que ela existe.

⚠️ **`banco_conexoes` não tem nada a recuperar:** as três conexões estão com
`client_id_secret_id` e `client_secret_secret_id` **nulos** nos dois bancos. Nunca foram
cadastradas.

## Onde fica o Vault no Supabase

**Integrations → Vault → Secrets**, com botão *Add new secret*. Conferido em São Paulo agora:
**«No secrets added yet»**. Os valores atuais saem do SQL editor do Cloud com
`select name, decrypted_secret from vault.decrypted_secrets order by name;` — na tela dele, não
aqui.

⚠️ **Nenhum valor de segredo foi lido nem transportado nesta sessão.** Só nome, id e comprimento.

## O script do storage

Escrito em `~/Downloads/Contratos/backup-supabase/subir-storage-sp.sh`, sintaxe conferida, **não
executado**. Sobe os 128 arquivos por `POST /storage/v1/object/<bucket>/<caminho>` preservando o
caminho exato — e o caminho importa: são seis níveis diferentes
(`care-photos/occurrences/<uuid>/`, `products/`, `bts/`, `machines/`, `produtos/buckler/`,
`legal-contratos/<uuid>/`).

- a `service_role` key é digitada com `stty -echo`: não vai para a tela, nem para o histórico, nem
  para disco
- `x-upsert: true` — rodar de novo não duplica, então falha parcial se resolve repetindo
- conta e compara com 128 no fim

⚠️ **Por que não subi pelo painel:** o *file input* do navegador perde a estrutura de pastas, e a
`legal-contratos` tem arquivos de ~30 MB, acima do teto de 10 MB por chamada da ferramenta. Seria
128 uploads em dez pastas diferentes, à mão, com chance real de arquivo no lugar errado.

## Pendências

- ⏳ Gustavo rodar o script e cadastrar os 6 segredos.
- ⏳ `alter role worker_banco with login password '…';`
- ⏳ `fly secrets set` nos dois workers.
- ⏳ O corte: seis linhas do `.env` e uma do `config.toml`.

