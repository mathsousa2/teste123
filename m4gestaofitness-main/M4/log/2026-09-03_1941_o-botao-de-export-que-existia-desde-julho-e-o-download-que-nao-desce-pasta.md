---
data: 2026-09-03T19:41:00Z
titulo: O botão de export que existia desde julho, e o Download que não desce pasta
estado: EM ANDAMENTO — export disparado às 19:38 UTC, link por e-mail pendente
---

- ⭐ **O achado do dia, e ele derruba metade do que eu escrevi de manhã: existe um botão
  oficial de export do banco no Lovable, e ele está lá desde 03/07/2026.**
  `Mais → Cloud → Overview → Advanced settings → Export project data → Export data →
  Start export`. **Conferido na conta do Gustavo, não na documentação: eu abri a tela.**

- **O que o botão diz, palavra por palavra, no diálogo de confirmação:**
  *"We'll create a database export and email you a temporary download link when it's ready.
  You can start one export every 24 hours."* e, na caixa de aviso, *"Your export will be
  saved to Cloud storage — Once completed, your export will be available in your Cloud
  storage. **Once Cloud has been disabled, you will no longer be able to download your
  exports.**"*

- 🔴 **Essa última frase é uma armadilha de ordem, e ela mata um projeto inteiro se for
  invertida:** o arquivo do export mora *dentro* do Cloud. **Baixar para o Mac vem ANTES de
  `Remove Lovable Cloud`, sempre.** Remover primeiro apaga o próprio backup junto.

- **Disparado às 19:38 UTC de hoje.** Retorno na tela: *"Database export started — We'll
  email you a download link when it's ready."* ⏳ **O link ainda não chegou** — o e-mail é o
  próximo passo, e o arquivo tem de ser baixado e guardado no Mac.

#### O que o export oficial contém, segundo a Lovable

- **Contém:** *"your full database, both structure and data"* — esquema e dados, num dump SQL.
- **NÃO contém**, e a documentação lista: *"files in storage buckets, edge function code, or
  your project's secrets"*.
- **Tetos:** **5 GB** por export, **um por projeto a cada 24 horas**. O banco do M4 tem
  **138 MB**. ⭐ **Folga de 36×.**

- ⚠️ **Contradição registrada, não resolvida — as senhas dos 16 usuários.** A documentação da
  Lovable diz *"User passwords are not exported in a usable form either, so plan a password
  reset flow for migrated users"*. **Dois guias independentes de terceiros afirmam o
  contrário** — que o dump traz o schema `auth` inteiro **com os hashes bcrypt**, e que o
  login com a senha original funciona depois do restore. **Eu não escolho entre as duas: o
  arquivo chega hoje e a resposta está dentro dele.** Até lá, planejar com o caminho pessimista
  (redefinição de senha).
  ⭐ **E o que importa mesmo não muda com essa disputa:** os **`id`** dos usuários vêm no dump
  de qualquer jeito, e eram eles — não as senhas — que quebrariam `user_roles`, `user_units`,
  `legal_user_roles`, `conferido_por` e `devolvido_por`.

#### ⚠️ O erro meu, e é o mesmo erro de duas horas atrás

- **O `Plano_Retomar_Supabase_2026-09-03.md` (§2 e §3) foi escrito em cima da premissa de que
  não havia caminho oficial de saída** — e por isso a Fase 0 inteira é eu gerando esquema e
  dados à mão pelo MCP, tabela por tabela, em ~40 consultas. **O botão existia havia dois
  meses.** A frase que eu usei como base — *"não há migração automática"* — é verdadeira e é
  sobre **outra coisa**: não há migração *automática* de um lado para o outro, mas há **export
  oficial**. Eu li uma e concluí a outra.
- 🔴 **É a segunda vez no mesmo dia.** De manhã eu escrevi o `09_baixar_arquivos.sh` inteiro em
  volta de uma chave `service_role` que não existe para contas do Lovable Cloud, e a lição
  registrada foi *"medir na fonte vem antes de construir"*. **Registrei a lição às 18:32 e
  repeti o erro no documento das 18:09, que não revi.** A lição não pega só escrevendo — tem de
  virar o primeiro passo do próximo trabalho.
- **A cópia da manhã não foi jogada fora, e continua valendo por três motivos:** ela é
  **legível** (JSON e SQL, dá para conferir a olho); ela é o **gabarito de conferência** contra
  o qual o dump oficial vai ser medido; e ela existiu **nas 3 horas** em que não havia nenhuma
  outra. ⚠️ Mas **o dump oficial passa a ser o backup de referência**, e a cópia da manhã vira
  segunda via.

#### O Storage — o botão existe, e ele não faz o que a documentação promete

- **Existe `Mais → Cloud → Storage`**, com os três buckets (`care-photos`, `financiamentos`,
  `legal-contratos`), caixa de seleção por linha e botões **Download** e **Delete**.
- **Testado, não suposto:** selecionei **1 arquivo** (`care-photos/machines/144dd03a-…/
  1785168791648-u2mbue.jpg`, 2,5 MB) e cliquei Download → **"Successfully downloaded 1 files"**.
  ✅ **Funciona em arquivo.**
- 🔴 **Selecionei as 5 pastas da raiz do `care-photos` (`bts`, `machines`, `occurrences`,
  `products`, `produtos`), o painel disse "5 items selected", cliquei Download — e não desceu
  nada.** Rodapé: `0.0 KB for 0 files`. **O Download não entra em pasta.**
- ⚠️ **Contradição com a documentação da Lovable**, que diz *"select one or more items and
  download them. Multiple files download as a zip archive"*. **É verdade para arquivos e falso
  para pastas**, e a documentação não distingue os dois.
- **A estrutura medida do `care-photos` é de três níveis:** `care-photos/machines/<uuid da
  máquina>/<arquivo>.jpg` — e a pasta que eu abri tinha **um único arquivo dentro**. Com 123
  fotos, baixar pela tela é descer em ~123 pastas, uma a uma. ⏳ **Não é caminho.**
- ⭐ **Então o §4 do `Backup_Supabase_LEIA-ME_2026-09-03.md` continua valendo em substância,
  por um motivo novo:** não é que falte botão — o botão existe e **não desce pasta**. O caminho
  para as 123 fotos continua sendo `createSignedUrls` pela sessão do app, como já estava
  escrito lá.

#### Medições novas de hoje, todas lidas na tela

| | medido |
|---|---|
| **região do banco** | 🔴 **US West (Oregon)** — não é São Paulo |
| versão | **PostgreSQL 17.6.1.127** |
| tamanho da instância | **Tiny** |
| disco | **0,42 GB de 2 GB**, 1,51 GB livres |
| usuários no Auth | **16** |
| com identidade **Google** | **6** |
| **sem senha nenhuma** | **4** — só provedor externo ou convite nunca aceito |
| composição | 7 `email` com senha · 3 `email+google` com senha · 3 `email` sem senha · 2 `google` com senha · 1 `google` sem senha |
| jobs do `pg_cron` | **0** |
| objetos no Storage | **126** |

- ⭐ **A região é um argumento a mais para migrar, e ninguém tinha medido:** o banco roda em
  **Oregon**. Um projeto novo em `sa-east-1` (São Paulo) **reduz** latência para as unidades e
  para os workers da Fly em `gru` — a migração deixa de ser só sobre posse.

- 🔴 **Os 6 usuários com Google são um item de trabalho que não estava em nenhum plano.** A
  documentação da Lovable é explícita: *"Managed OAuth configuration and automatic token
  refresh are only available when the backend runs on the built-in backend (Cloud)"*. **Num
  Supabase próprio, o Gustavo precisa criar o próprio cliente OAuth no Google Cloud Console**
  (`client_id` / `client_secret`), cadastrá-lo no Auth do projeto novo e registrar as URLs de
  redirect novas. **Sem isso, 6 pessoas não entram** — e **3 delas não têm identidade `email`
  nenhuma** para cair no "esqueci minha senha".

#### O caminho oficial de saída, como a Lovable o descreve

- **Não existe migração automática em nenhum dos dois sentidos** — a frase é da própria
  documentação: *"There is no automatic migration between the built-in backend (Cloud) and your
  own Supabase project, in either direction"*. E **Supabase → Cloud não é suportado de jeito
  nenhum**: a porta só abre para um lado.
- **A ordem que a Lovable e os guias descrevem:** exportar → baixar → criar o projeto próprio →
  restaurar → conferir → **`Remove Lovable Cloud`** → e **só então** aparece
  *"Already have a Supabase project? Connect it here"*, ligando o mesmo projeto Lovable ao
  Supabase do Gustavo.
- 🔴 **`Remove Lovable Cloud` é irreversível** — o diálogo pede dois *checkboxes* e digitar o
  nome do projeto. **E é o passo que apaga o export junto.**
- ⚠️ **Não confirmado, e tem de ser antes do corte:** eu conferi que **hoje não há nenhum link
  de "conectar meu Supabase" na tela do Cloud** com o Cloud ativo. Se o botão de conectar
  realmente só nasce **depois** do Remove, então existe uma janela em que o M4 fica **sem
  backend nenhum**. **Isso precisa ser perguntado ao suporte antes de qualquer remoção** — é a
  quinta pergunta, e ela entra na lista do §3 do plano.

#### O que muda no plano, em uma linha cada

- **Fase 0 (backup):** deixa de ser eu gerando à mão → **é o botão oficial**. ✅ Disparado.
- **Fase 2 (esquema) e Fase 3 (dados):** deixam de ser dois trabalhos → **são um `pg_restore`**
  do mesmo arquivo, e some o risco de ordem de dependência entre 111.667 linhas.
- **Fase 5 (usuários):** os **`id`** vêm no dump. ⚠️ As **senhas** estão em contradição.
  🔴 **E ganhou um item novo: o OAuth do Google, 6 usuários.**
- **Fase 4 (arquivos):** inalterada em substância — o Download da tela não desce pasta.
- **Segredos do Vault:** inalterado — **6 nomes conhecidos, valores recadastrados à mão.**

#### Pendências abertas ao fim desta sessão

- ⏳ **Baixar o arquivo do export** quando o e-mail chegar, e guardar no Mac ao lado da cópia
  da manhã. **Antes de qualquer outra coisa.**
- ⏳ **Abrir o arquivo e responder a pergunta das senhas** — `auth.users.encrypted_password`
  está lá com hash utilizável, ou não?
- ⏳ **As 4 perguntas ao suporte da Lovable** (§3 do plano) continuam sem ser feitas, **e agora
  são 5**: a quinta é se o "Connect it here" existe sem remover o Cloud antes.
- ⏳ **As 123 fotos do `care-photos`** continuam sem cópia. Caminho: `createSignedUrls` pela
  sessão do app.
- ⏳ **Decidir se migra.** O Gustavo escolheu hoje *"só o backup oficial, por enquanto"*.

#### Fontes

- Lovable — [Advanced settings](https://docs.lovable.dev/features/advanced-settings) ·
  [Lovable Cloud](https://docs.lovable.dev/integrations/cloud) ·
  [Connect to Supabase](https://docs.lovable.dev/integrations/supabase) ·
  [Storage](https://docs.lovable.dev/features/storage) ·
  [Deployment, hosting and ownership](https://docs.lovable.dev/tips-tricks/deployment-hosting-ownership) ·
  [Deploying outside Lovable](https://docs.lovable.dev/tips-tricks/external-deployment-hosting) ·
  [Changelog, 03/07/2026](https://docs.lovable.dev/changelog)
- Supabase — [Identifying Lovable backend](https://supabase.com/docs/guides/troubleshooting/identify-lovable-cloud-or-supabase-backend)
- Terceiros, usados só para as contradições — [axonbuild](https://axonbuild.com/blog/moving-off-lovable-cloud/) ·
  [CarolMonroe22/lovable-cloud-to-supabase-migration](https://github.com/CarolMonroe22/lovable-cloud-to-supabase-migration) ·
  [bworlds](https://www.bworlds.co/learn/how-to-migrate-off-lovable-cloud/)
