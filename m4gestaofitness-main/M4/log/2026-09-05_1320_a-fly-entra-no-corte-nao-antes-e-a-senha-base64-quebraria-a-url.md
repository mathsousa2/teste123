---
data: 2026-09-05 13:20 UTC
titulo: A Fly entra no corte, não antes — e a senha em base64 quebraria a URL
estado: MEDIDO · comandos da Fly prontos, a executar NO corte · senha precisa ser refeita
---

## 🔴 Correção de ordem: a Fly não pode ir antes do app

Eu vinha listando «`fly secrets set` nos dois workers» como um passo solto, antes do corte. **Está
errado.** Os dois robôs **escrevem** no banco. Se apontarem para São Paulo enquanto o app ainda usa
o Lovable Cloud, o `m4-worker-banco` busca extrato e grava **na cópia** — e a produção fica sem
esses lançamentos. Buraco de dado silencioso, e chato de remendar depois.

⭐ **A Fly entra no mesmo instante do `.env`.** O corte deixou de ser uma lista e passou a ser **um
momento só**: `.env` + `config.toml` + os dois `fly secrets set` + `care_webhook_secret` + publish.

## O que os robôs têm hoje

| app | variáveis |
|---|---|
| `m4-worker-banco` | `DATABASE_URL` + 12 do Santander (cert, senha, client id/secret × 3 unidades) |
| `m4-worker-leitor` | `PGDATABASE`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `DATABASE_URL`, `ANTHROPIC_API_KEY` |

⭐ **O `DATABASE_URL` tem o MESMO digest (`693420210f25e590`) nos dois apps** — os dois usam a mesma
string. Um valor a trocar, aplicado em dois lugares.

⚠️ **O leitor tem as duas formas ao mesmo tempo:** `DATABASE_URL` e as `PG*` avulsas. Não dá para
saber pelo `secrets list` qual o código usa. **Então trocam-se as duas**, coerentes entre si — sai
mais barato que ler o código do worker, que nem está na pasta compartilhada.

⭐ E o `ANTHROPIC_API_KEY` no leitor confirma o que já estava registrado: o leitor de contratos fala
com a Anthropic **direto**, não pelo gateway da Lovable. A migração não encosta nele.

## 🔴 A senha em base64 quebraria o `DATABASE_URL`

O painel do Supabase avisa: *«If your database password contains special characters,
percent-encode them in the connection string.»*

`openssl rand -base64 24` gera do alfabeto que inclui **`+` e `/`** — e os dois têm significado
dentro de uma URI. Com 32 caracteres, a chance de sair pelo menos um é de cerca de **2 em 3**. O
resultado seria uma senha truncada ou uma URL inválida, descoberta só quando o robô não conectasse.

⭐ **A correção é gerar de novo com alfabeto seguro:** `openssl rand -hex 24` — 48 caracteres, só
`0-9a-f`, nada que precise de escape em URI, em `.env` ou em shell. Refazer custa um `alter role` e
um `update` no cofre.

## Os dados de conexão, medidos no painel

```
direta   host db.mfksixaunpfmzbhfwqqq.supabase.co   porta 5432  base postgres  user worker_banco
pooler   host aws-0-sa-east-1.pooler.supabase.com   porta 5432  base postgres
         user worker_banco.mfksixaunpfmzbhfwqqq     <- formato <papel>.<ref>
```

⭐ **Para a Fly, a direta é a indicada**, e por dois motivos que o próprio painel dá: *«Direct
connection: ideal for applications with persistent and long-lived connections such as those running
on virtual machines or long-standing containers»* — que é exatamente uma máquina da Fly — e *«use
direct connection if connecting via an IPv6 network»*, que é o caso da Fly.

⚠️ **Mas isso é a leitura da documentação, não uma medição.** A direta do Supabase só atende por
IPv6. Se a máquina da Fly não resolver AAAA, a conexão falha. **O pooler fica pronto como plano B**
— é trocar uma linha. Só se sabe no corte, pelo log do worker.

## Pendências

- ⏳ Refazer a senha com `openssl rand -hex 24` e regravar em São Paulo (cofre + `alter role`).
- ⏳ **No corte, tudo junto:** `.env` (6 linhas), `config.toml` (1), os dois `fly secrets set`,
  `care_webhook_secret` novo nos dois lados, publish.
- ⏳ Depois do corte: as 3 chaves do EVO pela tela de admin.
- ⏳ Teto de gasto desligado; ensaio `nygydokpmwsiznoelbac` a $10/mês.

