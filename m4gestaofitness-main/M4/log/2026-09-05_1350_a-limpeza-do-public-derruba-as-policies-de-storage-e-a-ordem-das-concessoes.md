---
data: 2026-09-05 13:50 UTC
titulo: Limpar o public derruba as policies de storage — e a ordem das concessões decide tudo
estado: CORTE MARCADO para 05/09 22:30 (São Paulo) · cinco arquivos prontos · lembrete às 22:10
---

Corte marcado. Ao preparar os comandos, duas coisas apareceram que só teriam se mostrado às
onze da noite, com o app no meio da troca.

## 🔴 1. `drop schema public cascade` mata as 9 policies de storage

As policies dos buckets chamam funções que moram no `public` — `has_role`, `is_approved`,
`care_is_membro`, `care_is_gestao`, `care_can_edit_catalog`, `can_access_unit`. Estão escritas sem
qualificar o schema, então na leitura crua da `pg_policies` elas **não parecem** depender do
`public`. Dependem.

⚠️ **Limpar o `public` derruba as nove por dependência** — e sem elas nenhum PDF e nenhuma foto é
servido, mesmo com os 128 arquivos intactos. Os **buckets e os arquivos sobrevivem**; só as regras
de acesso caem.

⭐ O SQL de recriação foi extraído da migration `m4_storage_buckets_e_policies` já aplicada e
guardado em arquivo. Não vai depender de ninguém lembrar.

## 🔴 2. A ordem das default privileges é o que separa 64 de 135

Medido nos dois bancos: ambos têm em `pg_default_acl`, para o schema `public`,
`anon=X, authenticated=X` sobre **funções**. É essa entrada que, na madrugada de 05/09, abriu as
135 funções depois do restore.

⭐ **`drop schema public` apaga essa entrada junto.** Então a sequência certa é:

1. limpar o `public` — a entrada de default privileges morre com ele
2. restaurar — as funções recebem **só** as concessões que vieram no dump → **64 / 114**
3. **só então** recriar as default privileges, copiadas da origem

⭐⭐ **Assim não é preciso reaplicar os 92 `revoke` de ontem.** A correção deixa de ser um remendo
depois do erro e vira uma questão de ordem. E o passo 3 importa: sem ele, função nova criada pelo
agente da Lovable no futuro **não seria alcançável pelo navegador**, e o defeito apareceria semanas
depois como um 403 sem explicação.

⚠️ **Se o passo 3 rodar antes do 2, reabre tudo.** Está escrito dentro do arquivo.

## O delta do dia, medido

| | |
|---|---|
| migrations na origem | **31** — nenhuma nova desde a medição do §7 |
| arquivos de storage novos hoje | **0** |
| usuários novos | **0** |
| usuários com `updated_at` mexido | 2 — carimbo de login, nada de conteúdo |
| identidades alteradas | 0 |

⭐ **Os números de aceite do runbook continuam válidos.** E o `auth` **não precisa ser recarregado**:
os 16 usuários e as 19 identidades já estão em São Paulo desde ontem, inalterados. Some do corte a
dança das duas passadas do `auth` — e, como o `auth.users` já está povoado, **as 18 FK que falharam
ontem devem entrar sozinhas** desta vez. Está no aceite: 294 constraints.

## Os cinco arquivos, em `~/Downloads/Contratos/backup-supabase/corte/`

| | |
|---|---|
| `01_preparar_sao_paulo.sql` | trava anti-banco-errado + limpa o `public` |
| `02_restaurar.sh` | acha o Postgres.app sozinho, pede a senha com `stty -echo`, mostra sha256 e tamanho antes |
| `03_storage_policies.sql` | recria as 9 policies |
| `04_default_privileges.sql` | devolve as concessões automáticas — **só depois do restore** |
| `05_aceite.sql` | os doze números, para rodar nos dois bancos e comparar |

Todos os SQL começam com a mesma trava do `pg_cron`. Nenhum deles roda no Lovable Cloud por engano.

⚠️ **Falta na lista do Gustavo:** a **senha do banco de São Paulo** (papel `postgres`, definida na
criação do projeto) — o `pg_restore` pede. É diferente da senha hex do `worker_banco`.

## Combinado

- ⏰ **Lembrete agendado para 22:10** (01:10 UTC de 06/09): remedir a origem e conferir os números
  de aceite antes da Fase 1.
- ⏳ Corte às **22:30**, janela de ~2 horas com ninguém escrevendo no M4.

