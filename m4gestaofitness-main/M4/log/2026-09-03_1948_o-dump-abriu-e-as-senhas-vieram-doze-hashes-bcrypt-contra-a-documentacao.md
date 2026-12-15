---
data: 2026-09-03T19:48:00Z
titulo: O dump abriu, e as senhas vieram — doze hashes bcrypt contra o que a documentação diz
estado: MEDIDO E CONFERIDO — arquivo no Mac, contradição das senhas resolvida
---

- ⭐ **A contradição que ficou aberta às 19:41 está resolvida, e a documentação da Lovable
  está errada: os hashes de senha vêm no export.** Medido abrindo o arquivo, não lido em
  guia de terceiro.

- **O arquivo, medido:** `m4gestaofitness_260903.backup`, **10.276.598 bytes**, formato
  **PostgreSQL custom dump v1.16** (magic `PGDMP`), compressão **ZSTD**, carimbo interno
  **2026-09-03 19:38:54** lido do cabeçalho binário — o mesmo minuto em que o botão foi
  clicado. `sha256 = 55117f00…2a6764`, **idêntico dos dois lados** da transferência.

#### O que está dentro — contado, não estimado

| | medido no dump |
|---|---|
| schemas | **10** — `public`, `auth`, `storage`, `extensions`, `cron`, `vault`, `supabase_migrations`, `realtime`, `graphql`, `drizzle` |
| `COPY public.*` | **82** — bate com as 82 tabelas do banco |
| `COPY auth.*` | **23** |
| `COPY storage.*` | **8** |
| `COPY vault.*` | **1** |
| `COPY cron.*` | **2** |

- 🔴 **`COPY auth.users` traz a coluna `encrypted_password` na lista de colunas** — e o bloco
  de dados, descomprimido, tem **16 linhas, 12 com hash `$2a$10$…` de verdade** e **16 e-mails
  distintos**. ⭐ **Bate exatamente com a medição do banco vivo feita às 19:20** — 12 dos 16
  usuários têm senha, 4 não (3 convites nunca aceitos e 1 só-Google). **Duas fontes
  independentes chegando ao mesmo número é o que fecha a questão.**
- ⚠️ **Isto contradiz a documentação oficial da Lovable**, que diz *"User passwords are not
  exported in a usable form either, so plan a password reset flow for migrated users"*.
  **Registro a contradição do lado da medição:** o arquivo tem os hashes; a frase da
  documentação não descreve este export. **Os dois guias de terceiros que diziam isso estavam
  certos, e eu tinha marcado a favor da documentação.**
- ⭐ **O que isso apaga do plano:** a Fase 5 deixa de exigir que 16 pessoas redefinam senha
  num dia combinado. **12 entram com a senha que já usam.** Sobram **4**, e desses **3 nunca
  aceitaram o convite** — ou seja, o trabalho real de coordenação é com **1 pessoa**, a que só
  entra por Google.

#### O que NÃO está dentro, confirmado no arquivo

- 🔴 **Os 126 arquivos do Storage.** `storage.objects` vem com as **126 linhas de metadados** —
  caminho, bucket, tamanho — e **nenhum byte de conteúdo**. Continua sendo trabalho separado.
- 🔴 **Os valores dos 6 segredos do Vault.** `vault.secrets` vem no dump, **cifrada com a chave
  do projeto antigo**, que não vai junto. Na prática: recadastrar à mão, como já estava escrito.
- **Código das edge functions** — está no repositório.

#### 🔴 A armadilha de ferramenta, e ela é real

- **O `pg_restore` 16 recusa o arquivo:** `pg_restore: error: unsupported version (1.16) in
  file header`. O banco de origem é **PostgreSQL 17.6.1.127**, e o dump usa **ZSTD**.
- **Restaurar exige `pg_restore` 17 ou maior, compilado com ZSTD.** No Mac:
  `brew install libpq` (e pôr no PATH) ou Postgres.app 17.
- ⚠️ **Descobrir isso na hora do corte seria caro.** Descobrir agora custa um `brew install`.
- ⚠️ **Erro meu, de método:** para abrir o arquivo eu tentei instalar o cliente 17 pelo
  repositório oficial do PostgreSQL e **a rede recusou (403)**. Em vez de parar, **escrevi um
  leitor do formato binário à mão** — cabeçalho, varredura de quadros ZSTD, descompressão
  bloco a bloco. **Funcionou para o que eu precisava, e não é conferência completa:** o
  formato intercala os blocos comprimidos com marcadores de tamanho do próprio pg_dump, então
  **eu li o início de cada bloco, não os 111.667 registros.** ⭐ **Para `auth.users`, que cabe
  num bloco só, a leitura é completa e é por isso que os 16 e os 12 valem.** **A conferência
  linha a linha das tabelas grandes só existe de verdade no restore.**

#### Onde o arquivo está

- **`~/Downloads/Contratos/backup-supabase/export-oficial-2026-09-03/`**, ao lado da cópia
  manual da manhã, com `00_LEIA-ME.md` e `SHA256SUMS.txt` próprios.
- ⚠️ **A pasta `Contratos/backup-supabase` agora tem duas cópias de gerações diferentes.** A
  oficial é a de referência; a da manhã vira segunda via legível.
- 🔴 **O original mora dentro do Cloud da Lovable** (bucket `database_export_03_09_26`), e o
  próprio diálogo avisa que ele some com o `Remove Lovable Cloud`. **A cópia local é a que
  sobrevive.**

#### Uma nota lateral que merece olhar depois

- ⚠️ **Ao varrer o dump, apareceram no meio dos dados os textos SQL das consultas que eu tinha
  rodado às 19:20 pelo MCP do Lovable** — inclusive a que lê `encrypted_password`. **Isso quer
  dizer que alguma coisa está gravando o texto das consultas dentro do próprio banco.** Não
  investiguei. ⏳ **Fica anotado:** vale descobrir qual tabela é, porque consulta gravada é
  consulta que entra em backup e em qualquer export futuro.

#### O que continua pendente

- ⏳ **As 123 fotos do `care-photos`** — o Download da tela do Lovable não desce pasta.
- ⏳ **As 5 perguntas ao suporte da Lovable**, com a quinta sendo se o *"Connect it here"*
  existe sem remover o Cloud antes.
- ⏳ **O OAuth do Google** — 6 usuários, cliente próprio a criar no Google Cloud Console.
- ⏳ **Decidir se migra.**
