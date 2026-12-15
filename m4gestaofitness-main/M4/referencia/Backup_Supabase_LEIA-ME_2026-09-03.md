---
tipo: referencia
area: infra
---

# Cópia do banco do M4 — 03/09/2026, 18:32 UTC

Esta pasta é a **primeira cópia dos dados do M4 sob o controle do Gustavo**. Até hoje não
existia nenhuma: o projeto Supabase `umwcyhvhtukgknhrvvee` pertence ao Lovable, e a conta
dele não tem acesso ao painel.

⚠️ **Isto é uma cópia, não um backup automático.** Ela envelhece a partir do minuto em que
foi feita. Refazer é o mesmo trabalho de hoje.

---

## 1. O que foi copiado — conferido, não estimado

| | medido |
|---|---|
| tabelas no banco | **82** |
| tabelas com linha nesta cópia | **81** |
| linhas no banco | **111.667** |
| linhas nesta cópia | **111.667** |
| divergência tabela a tabela | **nenhuma** |

⭐ **A única tabela sem arquivo de dado é `care_phone_verifications`, e ela está vazia no
banco.** O `CREATE TABLE` dela está no `01_esquema_completo.sql` — um restore a recria
vazia, que é exatamente o certo.

Também estão aqui, conferidos um a um contra o `pg_catalog`:

| | no banco | no `01_esquema_completo.sql` |
|---|---|---|
| tabelas | 82 | **82** `create table` |
| enums próprios | 9 | **9** `create type` |
| constraints | 295 | **295** `add constraint` |
| índices avulsos | 100 | **100** `create index` |
| índices de constraint | 112 | *voltam pelas 295 constraints* |
| funções | 135 | **135** `create function` |
| triggers de usuário | 33 | **33** `create trigger` |
| RLS ligado | 82 tabelas | **82** `enable row level security` |
| policies | 159 | **159** `create policy` |

⚠️ **Duas correções ao `Plano_Retomar_Supabase`, medidas hoje e erradas lá:** o plano diz
**39 triggers** — são **33** (os 371 do `pg_trigger` incluem os internos de chave
estrangeira, que não se escreve à mão); e diz **100 índices** como se fossem todos — são
**100 avulsos de 212**, sendo os outros 112 criados pelas constraints. **Nada falta no
arquivo**; o que estava errado era a contagem no plano.

---

## 2. Os arquivos

| arquivo | o que é |
|---|---|
| `01_esquema_completo.sql` | O esquema inteiro em SQL executável, na ordem de aplicação: extensões → enums → tabelas → índices → funções → triggers → policies. **Gerado do banco vivo, não das migrations.** |
| `02_dados_finance_legal.json` | 43 tabelas do Finance e do Legal |
| `03_dados_care.json` | 32 tabelas do Care e do `proj_` |
| `04_banco_transacoes.json` | `banco_transacoes` — **11.748 linhas**, array puro |
| `05_usuarios_storage_vault.json` | Os 16 usuários (**id e e-mail apenas**), os 3 buckets, o resumo dos 126 arquivos e os **nomes** dos 6 segredos do Vault |
| `06_dados_evo_vendas.json` | `evo_sales_dump` 3.182 · `evo_venda_dump` 1.736 · `evo_venda_item_dump` 1.855 |
| `071`–`074_dados_evo_checkin_p*.json` | `evo_checkin_dump` — **51.992 linhas** em 4 partes (13.000 · 13.000 · 13.000 · 12.992) |
| `081`–`086_dados_evo_deposit_p*.json` | `evo_deposit_dump` — **37.301 linhas** em 6 partes (6.000 ×5 + 7.301) |
| `09_arquivos_lista.tsv` | Os **126** caminhos do Storage, com bucket e tamanho. **212.526.056 bytes** somados |
| `09_baixar_arquivos.sh` | Baixa esses 126 arquivos. **Quem roda é o Gustavo** — ver §4 |
| `SHA256SUMS.txt` | Impressão digital de cada arquivo desta pasta |

**Como conferir que nada se corrompeu**, dentro desta pasta:

```
shasum -a 256 -c SHA256SUMS.txt
```

---

## 3. O que NÃO está aqui, e por quê

### 3.1 Os arquivos do Storage — 126 arquivos, 203 MB
Só os **caminhos** estão (`09_arquivos_lista.tsv`), e está certo assim. Ver §4, que mudou
depois que eu medi: **a chave `service_role` não existe para contas do Lovable Cloud**, e
os três PDFs que importavam o Gustavo já tem em original.

### 3.2 🔴 Os 6 segredos do Vault
Só os **nomes** estão: `care_webhook_base_url`, `care_webhook_secret`,
`evo_secret_key_ari`, `evo_secret_key_rdp`, `evo_secret_key_tai`, `worker_banco_senha`.
O conteúdo não foi lido por mim e não está em lugar nenhum desta pasta. Num projeto novo
eles são **recadastrados à mão**, pela tela que já existe.

⭐ **A `evo_credentials` foi conferida e não guarda segredo** — só um `secret_id` que
aponta para o Vault. A cópia dela aqui é inofensiva.

### 3.3 🔴 As senhas dos 16 usuários
**Nenhum hash foi lido nem gravado.** Só `id`, `email`, data de criação e provedor.
⭐ **O que importa mesmo são os `id`**: `user_roles`, `user_units`, `legal_user_roles`,
`conferido_por` e `devolvido_por` apontam para eles. Recriar os usuários **com os mesmos
`id`** (a Admin API aceita `id` na criação) preserva tudo; cada um redefine a senha pelo
"esqueci minha senha".

### 3.4 ⚠️ A coluna `raw` de quatro tabelas da EVO — decisão minha, com medida
`evo_checkin_dump`, `evo_deposit_dump`, `evo_venda_dump` e `evo_venda_item_dump` têm uma
coluna `raw jsonb` com o payload cru da API da EVO, **duplicado ao lado das colunas já
interpretadas**. Ela foi deixada de fora. Três razões, nesta ordem:

1. **Nenhuma função do banco lê `raw`** — conferido com `pg_get_functiondef` nas 135.
2. **É a resposta da própria API da EVO** — reimportável na origem, por definição.
3. **Pesa 63 MB dos ~88 MB** (`raw` do checkin 18 MB, do deposit 45 MB). Sem ela, a cópia
   inteira cabe em 70 MB.

🔴 **Se você quiser o `raw` também, é só pedir** — são mais ~15 consultas. O que ficou de
fora é rastro forense, não dado de operação.

---

## 4. Os arquivos do Storage — o que eu errei aqui, e o que vale

🔴 **Este parágrafo substitui o que estava escrito antes.** A primeira versão mandava rodar
`09_baixar_arquivos.sh` com a chave `service_role`. **Essa chave não existe para esta
conta**, e eu escrevi o script sem conferir. A documentação do Supabase é explícita sobre
projetos no Lovable Cloud: *«owned and managed by Lovable, not by your personal Supabase
account»*, com **❌** para Dashboard e **❌** para service_role / DB access.

### O que eu medi depois, e resolve

As policies do Storage são todas para `authenticated`, e a sessão do Gustavo passa nas duas
que importam — `legal_bucket_admin` (ALL, `is_approved` + `admin`) no `legal-contratos`, e
`care-photos read` no outro. ⭐ **A sessão do app lê os 126 arquivos. Nenhuma chave de
administrador é necessária.**

| | |
|---|---|
| **os 3 PDFs de `legal-contratos`** | O M4 Legal **já tem botão de baixar**, um por documento, em `/legal/contratos` — chama `linkDoDocumento({ baixar: true })`, que assina uma URL de 60 s. ⭐ **E na prática nem isso é preciso: são os originais que o Gustavo subiu, e ele os tem.** |
| **as 123 fotos de `care-photos`** | Sem botão em lote. O caminho é um trecho no console do navegador, logado, com `createSignedUrls` — o `PatioFotos.tsx` já faz isso. ⏳ **Não foi feito**, e não é o risco: são fotos de catálogo de produto e de ocorrência. |

⚠️ **O `09_arquivos_lista.tsv` continua valendo**: é o inventário, e é ele que diz o que
teria de ser recolocado num projeto novo **com o mesmo caminho** — as tabelas guardam
`storage_path`, e caminho diferente quebra o link dos contratos.

⚠️ **Lição de método, e é a do dia:** eu escrevi um script inteiro em volta de uma chave
sem antes conferir que ela existia, e mandei procurá-la num menu. O botão de baixar já
estava no app do próprio Gustavo, escrito há semanas. **Medir na fonte vem antes de
construir.**

---

## 5. Se um dia for preciso restaurar

Ordem, e ela importa:

1. Criar o projeto novo. **Região São Paulo (`sa-east-1`)**, **plano pago** — backup
   diário e *point-in-time recovery* são pagos, e foi a falta disso que começou tudo.
2. Rodar `01_esquema_completo.sql` **inteiro, na ordem em que está**.
3. Carregar os JSON em ordem de dependência: `units` e `profiles` primeiro, depois o
   resto. ⚠️ **Tabela vazia foi gravada como `null`, não `[]`** — em 21 chaves. Um script
   de restore tem de tratar `null` como lista vazia.
4. Rodar `09_baixar_arquivos.sh` apontando para o projeto **antigo**, e subir os arquivos
   no novo **preservando o caminho** — as tabelas guardam `storage_path`, e caminho
   diferente quebra o link dos contratos.
5. Recriar os 16 usuários **com os mesmos `id`**.
6. Recadastrar os 6 segredos do Vault.
7. ⚠️ **Criar o papel `worker_banco` com os mesmos `GRANT EXECUTE`** — sem isso o leitor
   de contratos para em silêncio, sem erro na tela.
8. Trocar `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nos Segredos de build do
   Lovable, e o `DATABASE_URL` do worker na Fly.

O plano longo, com as fases e a janela de corte, está em
`M4/Plano_Retomar_Supabase_2026-09-03.md`, no Projeto do Claude.

---

## 6. O que esta cópia não resolve

⚠️ **Ela não é backup automático.** Amanhã ela já está velha. As duas coisas que fecham o
risco de verdade continuam pendentes:

- **Perguntar ao suporte do Lovable** (4 perguntas, §3 do plano). A terceira —
  *qual é a política de backup e retenção do Lovable Cloud hoje* — **vale ser feita mesmo
  que a migração nunca aconteça**, porque hoje ninguém sabe a resposta.
- **Decidir se migra**, depois da resposta deles.

⭐ **111.667 linhas e 203 MB é o menor que este banco vai ser.** Cresce todo dia.

