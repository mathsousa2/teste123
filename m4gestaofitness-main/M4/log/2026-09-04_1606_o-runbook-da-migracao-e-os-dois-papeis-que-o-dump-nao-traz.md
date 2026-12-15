---
data: 2026-09-04T16:06:00Z
titulo: O runbook da migração escrito — e os dois papéis que o dump não traz
estado: RUNBOOK ESCRITO, nada executado — falta o ensaio
---

- **A pergunta do Gustavo:** *«ou seja, é possível fazer a migração, como ela é feita?»*
  ⭐ **Resposta: sim, e o caminho é oficial dos dois lados** — o Lovable exporta, a Supabase
  tem procedimento documentado de restore. **O único trecho sem rede é o `Remove Lovable
  Cloud`.** O passo a passo está em **`M4/Runbook_Migracao_Supabase_2026-09-04.md`**, que
  substitui as fases 0 a 3 do `Plano_Retomar_Supabase_2026-09-03.md`.

#### 🔴 O achado desta sessão: o dump não traz papel nenhum, e cita quatro

- **Medido dentro do arquivo: zero `create role`, zero `alter role`.** É o esperado — quem
  exporta papel é `pg_dumpall --roles-only`, e o Lovable não dá essa porta. **Mas o dump
  *cita* papéis em GRANT, e linha que cita papel inexistente falha.**

| papel citado | linhas no dump | existe num Supabase novo? |
|---|---|---|
| **`sandbox_exec`** | **121** | 🔴 **não** — é papel do Lovable Cloud |
| `dashboard_user` | 90 | ✅ sim |
| **`worker_banco`** | **28** | 🔴 **não** — é nosso |
| `supabase_etl_admin` | 1 | ✅ sim |

- ⭐ **`worker_banco` é o único papel customizado do M4** — conferido no `pg_roles`: 17 papéis
  não-`pg_`, e só ele não é da Supabase nem do Lovable.
- 🔴 **E não basta criar um papel qualquer: há funções com `session_user = 'worker_banco'`
  escrito dentro do corpo.** Nome diferente não serve.
- ⭐ **O `sandbox_exec` é a surpresa maior** — 121 linhas, mais do que o `worker_banco`, e é
  papel **do Lovable**, não do M4. Num Supabase próprio ele não existe. **Criar um
  `sandbox_exec nologin` vazio é mais seguro do que apagar 121 linhas do dump.**
- ⚠️ **Isso confirma o item 7 do §5 do `Backup_Supabase_LEIA-ME`**, que já avisava sobre o
  `worker_banco` — **e acrescenta o segundo papel, que ninguém tinha visto.**

#### O ponto delicado do restore, e ele tem nome

- **O schema `auth` já existe num projeto Supabase novo.** O `CREATE TABLE auth.users` do dump
  vai falhar com *already exists*. **O caminho documentado pela Supabase é: estrutura só do
  `public`; `auth` e `storage` só com dados.**
- 🔴 **E com `SET session_replication_role = replica` durante a carga.** A documentação da
  Supabase diz que é *"to prevent columns from being double encrypted"*. ⭐ **Traduzindo para o
  que importa aqui: com os gatilhos ligados, os 12 hashes bcrypt que sobreviveram no export
  podem ser re-cifrados na entrada — e os 12 logins morrem no restore.** É o detalhe que
  transforma a boa notícia de ontem em nada, se passar batido.
- ⚠️ **Não usar `--no-privileges` no `pg_restore`.** Ele apaga os GRANT, e os GRANT **são** a
  parede — as 15 `legal_worker_*` fechadas para `anon` são exatamente isso.

#### Extensões que o dump usa, lidas dentro dele

`pgcrypto` · `pg_net` · `pg_cron` · `supabase_vault` · `pg_stat_statements` — **ligar as cinco
no projeto novo antes do restore.**

- ⏳ **Pista para uma pendência antiga:** o `pg_stat_statements` está instalado. **Pode ser a
  explicação de por que apareceram textos de consultas minhas dentro do dump**, anotado no log
  das 19:48 de ontem. **Não conferido** — `pg_stat_statements` normalmente não persiste em
  tabela dumpável, então a pista é fraca.

#### ⭐ O ensaio, que o plano antigo não tinha

- **Restaurar primeiro num projeto Supabase descartável, contar os erros, ajustar, repetir —
  e só então o definitivo.** É o que separa migração de aposta, e não custa nada além de
  tempo.
- **A conferência tem gabarito pronto:** 82 tabelas · 111.667 linhas · 9 enums · 295
  constraints · 212 índices · 135 funções · 33 triggers · RLS em 82 · 159 policies · 16
  usuários com 12 hashes · **0 `legal_worker_*` alcançáveis por `anon`** · **as 7 impressões
  digitais do `CLAUDE.md` §7**.

#### Pendências que este runbook deixa explícitas

- ⏳ **O ensaio** — nada foi executado, nem um projeto Supabase foi criado.
- ⏳ **As perguntas ao suporte**, e a que bloqueia o corte é: **o "Connect it here" existe sem
  remover o Cloud antes?** Três fontes fazem na ordem «remove, depois conecta»; nenhuma prova
  que é impossível antes. **Se for obrigatório, há uma janela com o M4 sem backend, e ela
  precisa ser combinada.**
- ⏳ **As 123 fotos do `care-photos`** — a tela não desce pasta, o caminho é `createSignedUrls`.
- ⏳ **O OAuth do Google** — cliente próprio a criar, 6 usuários, 3 deles sem saída por senha.
- ⏳ **Atualizar o clone** em `~/Downloads/m4-repo` — parado no `0023`, o banco está no `0027`.
- ⏳ **Decidir** se sai também da hospedagem, ou só do banco.
