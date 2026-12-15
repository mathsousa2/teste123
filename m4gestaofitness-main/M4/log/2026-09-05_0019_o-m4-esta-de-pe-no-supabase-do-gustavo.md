---
data: 2026-09-05T00:19:00Z
titulo: O M4 está de pé no Supabase do Gustavo — 111.667 linhas, seis impressões digitais idênticas
estado: ENSAIO FEITO E CONFERIDO — falta o `auth` (16 usuários) e as 18 FK que dependem dele
---

- ⭐⭐ **O banco inteiro do M4 foi restaurado num projeto Supabase da conta do Gustavo, e
  passou na conferência.** Projeto `nygydokpmwsiznoelbac`, PostgreSQL **17.6**, `us-east-1`.
  **Nada em produção foi tocado — o M4 continuou rodando no Lovable Cloud o tempo todo.**

#### O gabarito, medido no destino contra o número de origem

| eixo | esperado | medido no destino |
|---|---|---|
| tabelas | 82 | ✅ **82** |
| enums | 9 | ✅ **9** |
| funções | 135 | ✅ **135** |
| policies | 159 | ✅ **159** |
| RLS ligado | 82 | ✅ **82** |
| triggers de usuário | 33 | ✅ **33** |
| índices | 212 | ✅ **212** |
| **linhas** | **111.667** | ⭐ **111.667 — exato** |
| **`legal_worker_*` alcançáveis por `anon`** | **0** | 🔴 ✅ **0** |
| `legal_worker_*` alcançáveis por `worker_banco` | 15 | ✅ **15** |

**E as seis impressões digitais do `CLAUDE.md` §7, com a receita exata delas:**

| eixo | md5 |
|---|---|
| policies `legal_*` (23) | `c3cfb442…8964` ✅ |
| funções `legal_worker_*` (15) | `992c8ce9…4f07` ✅ |
| as mesmas sem a gabarito (14) | `eab11d8a…bee2` ✅ |
| gabarito · texto (19) | `12f6c5a3…f209` ✅ |
| gabarito · faixa (19) | `f9296bf4…be0a` ✅ |
| gabarito · tipos (19) | `7c84a4e7…f6e0` ✅ |

⭐ **Seis de seis, byte a byte, num banco que nunca tinha visto o M4.**

#### Como foi feito

| | |
|---|---|
| ferramenta | `pg_restore` **18.6** (Postgres.app) no Mac do Gustavo |
| origem | `m4gestaofitness_260903.backup`, o export oficial de 03/09 |
| conexão | **Session pooler** (`aws-0-us-east-1.pooler.supabase.com:5432`), IPv4 |
| comando | `pg_restore --no-owner --schema=public --verbose -d postgres` |
| duração | ~3 minutos |

- ⭐ **Sem URL de conexão, e isso foi decisão de método:** os dados foram passados por
  variáveis (`PGHOST`, `PGUSER`, `PGPASSWORD` lida com `read -s`). **A senha não apareceu na
  tela, não entrou no histórico do zsh, e não passou por mim em momento nenhum.** Escapar
  caractere especial dentro de URL deixou de ser problema junto.
- ⭐ **Duas coisas tiveram de existir no destino ANTES**, e nenhum `pg_dump` as traz:
  os papéis **`worker_banco`** (28 GRANTs dependem, e há funções com
  `session_user = 'worker_banco'` no corpo) e **`sandbox_exec`** (121 linhas, papel do
  Lovable). **Sem eles, as 769 permissões teriam falhado todas** — e a parede que fecha as 15
  `legal_worker_*` para o `anon` é exatamente essas permissões.

#### Os 21 erros, e por que nenhum é defeito

- **18 são chave estrangeira para `auth.users`**, que está vazio: `..._user_id_fkey`,
  `..._created_by_fkey`, `profiles_approved_by_fkey`, `profiles_id_fkey`, em
  `care_device_sync`, `care_invites` (×3), `care_user_roles` (×2), `finance_emails` (×2),
  `finance_ia_perguntas`, `legal_invites` (×2), `legal_user_roles` (×2), `monthly_entries`,
  `profiles` (×2), `user_roles`, `user_units`.
  ⭐ **As linhas entraram todas — só as 18 constraints não foram criadas.** É consequência
  direta da ordem escolhida (`public` primeiro, `auth` depois), não de perda de dado.
- **3 são `permission denied to change default privileges`** — `ALTER DEFAULT PRIVILEGES FOR
  ROLE supabase_admin`, e nós conectamos como `postgres`. **Inofensivo:** o projeto novo já
  tem os defaults dele.
- ⭐ **Zero erros de tipo, de função, de policy ou de dado.**

#### ⚠️ Dois erros meus no caminho, os dois pegos antes de causar dano

- 🔴 **Eu ia mandar rodar `pg_restore --clean`.** Ele emite `DROP` para objetos de `auth`,
  `storage` e `realtime`, que são gerenciados pelo Supabase. **Podia quebrar o projeto de
  destino.** E `--no-acl=false`, que eu escrevi junto, **nem existe como flag**.
- 🔴 **Meu limpador de SQL apagava toda linha começada com `SET `** — e dentro de corpo de
  função isso é o `SET` do `UPDATE`. **Sete funções ficaram corrompidas** (`approve_user`,
  `approve_user_with_units`, `admin_update_user_profile`, `banco_pedido_expirar`,
  `banco_pedido_fechar`, `banco_pedido_pegar`, `banco_conexao_credenciais_gravar`). Peguei
  lendo a saída antes de aplicar.
- ⭐ **E foi esse segundo erro que decidiu o método:** **redigitar 330 KB de SQL por dentro de
  um modelo é pior do que qualquer atrito de instalar ferramenta.** Mover arquivo para banco é
  trabalho de cliente de banco. **Abandonei o caminho de aplicar o esquema pelo conector por
  isso, e foi a decisão certa.**
- ⚠️ **Erro de leitura meu, sem consequência técnica mas registrado:** o Gustavo perguntou
  *«já foi lido esse documento, mando outro mesmo assim?»* sobre o IPTU na tela do M4, e eu
  entendi que era sobre vídeo do YouTube. **Respondi a pergunta errada por uma rodada inteira.**

#### Um caminho de ferramenta que vale guardar

- 🔴 O `pg_restore` **16** recusa o arquivo (`unsupported version (1.16)`), e o repositório
  oficial do PostgreSQL, o Maven, o conda e o `ftp.postgresql.org` **estão todos bloqueados**
  do meu lado. O npm e o **arquivo do Ubuntu** não estão.
- ⭐ **`postgresql-client-17` sai do pool do Ubuntu 25.10 com `curl` + `dpkg-deb -x`**, sem
  `apt` e sem root. É assim que eu consigo ler o dump daqui.

#### O que falta, e é pouco

- ⏳ **Os 16 usuários do `auth`**, com os 12 hashes bcrypt. 🔴 **Precisa de
  `SET session_replication_role = replica` durante a carga** — senão os gatilhos re-cifram os
  hashes e os 12 logins morrem.
- ⏳ **Recriar as 18 FK** depois disso. São 18 `ALTER TABLE ... ADD CONSTRAINT` que já estão
  escritas dentro do dump.
- ⏳ **Os 126 arquivos do Storage** (203 MB), com o mesmo caminho.
- ⏳ **Os 6 segredos do Vault** e o **OAuth do Google** (6 usuários).
- ⏳ **Este projeto é de ensaio** — `us-east-1`, plano gratuito. **O definitivo é `sa-east-1`
  e pago**, pelo backup diário e o PITR.
- ⏳ **A pergunta que ainda bloqueia o corte:** o *«Connect it here»* existe sem remover o
  Cloud antes?
