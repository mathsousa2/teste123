---
data: 2026-09-05T00:25:00Z
titulo: As senhas sobreviveram — e o banco fechou em 295 constraints, sem um número fora do lugar
estado: ENSAIO COMPLETO — banco 100% conferido no Supabase do Gustavo
---

- ⭐⭐ **O ensaio fechou.** Depois do `public`, entraram o `auth` e as 18 chaves estrangeiras
  que dependiam dele. **Não sobrou um número fora do lugar.**

| eixo | esperado | medido no destino |
|---|---|---|
| usuários em `auth.users` | 16 | ✅ **16** |
| **com hash bcrypt `$2…`** | **12** | ⭐ **12** |
| identidades | 19 | ✅ **19** — **6 Google · 13 e-mail** |
| FK apontando para `auth.users` | 25 | ✅ **25** |
| **constraints totais em `public`** | **295** | ⭐ **295** |
| linhas em `public` | 111.667 | ✅ **111.667** |
| perfis ligados a um usuário real | 16 | ✅ **16** |
| `user_roles` órfãos | 0 | ✅ **0** |

- ⭐⭐ **A contradição de ontem está encerrada do lado da prática, não só do arquivo.** A
  documentação da Lovable diz que *"User passwords are not exported in a usable form"*.
  **Doze hashes bcrypt saíram do Lovable Cloud e estão de pé num Supabase do Gustavo.** O que
  ontem era «li dentro do dump» hoje é «está gravado no banco de destino».
- ⭐ **O `295` é o número que fecha tudo:** é exatamente o que o
  `Backup_Supabase_LEIA-ME_2026-09-03` mediu no banco de origem, conferido contra o
  `pg_catalog`. **Dois bancos, duas medições independentes, o mesmo número.**

#### 🔴 A armadilha de ordem do `auth`, e ela custa uma rodada

- **O `pg_restore` processou `auth.identities` ANTES de `auth.users`** — ordem do TOC, não
  ordem de dependência. Resultado: `identities_user_id_fkey` falhou inteira, **19 identidades
  perdidas**, e o `pg_restore` seguiu em frente sem alarde.
- ⭐ **Conserto: repetir só a parte das identidades depois que os usuários existem.**
  Segunda passada, `--table=identities` sozinha, saiu com **zero erro**.
- ⚠️ **Registrar no runbook: a carga do `auth` é em DUAS passadas, sempre.** Primeiro
  `--table=users --table=identities` (a de identities vai falhar, e tudo bem), depois
  `--table=identities` de novo.

#### ⭐ O risco do `session_replication_role` não existia, e isso foi medido

- A documentação da Supabase avisa para desligar os gatilhos durante a carga
  *"to prevent columns from being double encrypted"*, e eu tinha levado isso adiante como
  risco real de matar os 12 logins.
- **Medido no destino: `auth.users` tem 30 triggers e os 30 são `RI_ConstraintTrigger`
  internos de integridade referencial. Nenhum de usuário. Nenhum que toque em senha.**
- ⭐ **E ainda bem que foi medido, porque não daria para desligar:** o `postgres` do Supabase
  **não é superusuário** e não pode setar `session_replication_role`. **Se o risco fosse real,
  o caminho estaria fechado e a gente só descobriria na hora.**

#### As colunas, conferidas antes de carregar

- **34 colunas no dump, 35 no destino.** A única a mais é **`confirmed_at`, que é coluna
  gerada** — o `pg_dump` exclui de propósito e o Postgres calcula. **Nenhuma obrigatória de
  fora.** ⭐ Conferir isso antes custou uma consulta e teria explicado um erro feio depois.

#### O que ainda falta para o corte

- ⏳ **Os 126 arquivos do Storage** (203 MB), com o mesmo caminho — as 123 fotos do
  `care-photos` continuam sem cópia.
- ⏳ **Os 6 segredos do Vault**, recadastrados à mão.
- ⏳ **O OAuth do Google** — cliente próprio no Google Cloud Console. ⚠️ **As 6 identidades
  Google estão no banco, mas sem o cliente OAuth configurado elas não logam.**
- ⏳ **O projeto definitivo** — este é ensaio: `us-east-1`, plano gratuito. O de verdade é
  **`sa-east-1`, pago**, pelo backup diário e o PITR.
- ⏳ **A pergunta que bloqueia o corte:** o *«Connect it here»* existe sem remover o Cloud
  antes?
- ⏳ **Trocar as variáveis do build** (`VITE_SUPABASE_URL`, chave publicável,
  `project_id` do `config.toml`) — **esse pedaço é do agente do Lovable**, e é o único que é.
