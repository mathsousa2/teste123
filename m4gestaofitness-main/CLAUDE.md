# M4 Gestão Fitness — como se trabalha neste repositório

Plataforma modular de gestão para academias. No ar: **M4 Finance**, **M4 Care**, **M4 Legal**; planejados
Human e Supply. TanStack Start + TypeScript + Tailwind v4, Postgres no Supabase (**São Paulo**), workers
Node na Fly.io, **publicação pela Vercel**. A Lovable saiu em 08/09/2026 — construção, hospedagem e banco.

> Aqui há **regras**, cada uma com o porquê em uma linha. A história inteira de cada regra está em
> `M4/referencia/CLAUDE_2026-09-14_antes_do_emagrecimento.md` e nos registros de `M4/log/`. As regras por
> área carregam sozinhas quando você toca nos arquivos delas: `.claude/rules/banco.md` (migration, função,
> worker), `legal.md` (Legal e Finance), `tela.md` (rotas e componentes), `cofre.md` (`M4/`).
> ⭐ **Ao abrir, comece pelo `M4/INDICE.md`** — é curto e diz onde está o resto (§10).

<!-- Este arquivo entra INTEIRO em toda sessão. Meta: < 200 linhas (doc oficial). Comentário HTML não custa token. -->

## 0. 🔴 Quem faz o quê

| o quê | quem |
|---|---|
| código, telas, testes, migrations | **Claude Code**, no clone do Mac, via GitHub |
| publicar em produção | 🔴 **push no `main`** — a Vercel constrói e publica em ~1 min, sem ninguém apertar nada |
| aplicar migration | **Claude Code**, pelo MCP do Supabase (escrever o arquivo e aplicar são DOIS atos, os dois seus) |

- 🔴 **Empurrar para o `main` É publicar.** Só quando o Gustavo pedir, no momento. Trabalho grande vai em
  ramo, com preview da Vercel, e entra por PR (o `gh` não existe no Mac; o PR é aberto por ele).
- 🔴 **`grep -c "tela-teste" src/routeTree.gen.ts` tem de dar ZERO antes de commitar**, e o arquivo fica fora
  do commit enquanto houver andaime. *Porquê:* o plugin do TanStack o regenera a cada `dev`/`build`/`test`
  importando rotas `tela-teste-*` que o `.gitignore` impede de existir noutro clone — quebra o build na Vercel.
- 🔴 **Uma sessão por worktree.** O clone é compartilhado; em 05/09 edições de uma sessão foram no commit de
  outra. ⚠️ `M4/log/` é versionado (214 registros no `main`, 07/10): em worktree, o registro vai no próprio
  ramo, num commit à parte, e entra pelo PR (ver `cofre.md`). Até 07/10 esta linha dizia o contrário.
- ⚠️ **Este arquivo já descreveu o mundo errado duas vezes** (Lovable «escreve», Lovable «publica»), e das duas
  custou. Regra que sobrevive à decisão que descrevia é obstáculo com aparência de autoridade — remeça e corrija.

## 1. Medir vale mais que todas as outras

🔴 **Relatório não é medição** — nem o meu, nem o de outro agente, nem o que a tela parece dizer.

| o que | a fonte de verdade |
|---|---|
| o que mudou | `git diff` no clone, ou `git show` do commit — **o diff INTEIRO, não o relatório** (o defeito mora no que ele não menciona) |
| o banco | `execute_sql` do MCP do Supabase |
| a tela | o DOM do preview/produção, lido **duas vezes** (`tela.md`) |
| se compila / passa | `tsc --noEmit`; depois `bunx vitest run --root . --dir src` — ⚠️ `bun run test` varre `.claude/worktrees/` e mente |
| o commit de verdade | `git archive <ref> \| tar -x -C <pasta limpa>`, `bun install --frozen-lockfile`, rodar lá — a árvore de trabalho NÃO é o commit |

- 🔴 **Worktree empresta pacote do clone principal**: o Node sobe de `.claude/worktrees/<x>/` até o
  `node_modules` do clone e acha o que o commit não declara. O `cheerio` saiu do `bun.lock` com a atualização
  do TanStack e 3 arquivos de teste passavam no worktree e quebravam na pasta limpa (07/10, PR #46).
  O número que vale é o da pasta limpa.
- **Suíte: 129 arquivos, 1966 testes** (medida em `35b954d0`, 08/10, pasta limpa — os contatos de fora por pessoa e o
  arame dos CHECKs: +2 arquivos, +30 testes sobre 127 / 1.936 medidos no `main` em `bd177501`; antes, 127 / 1.936 em
  `307677ac` — as reuniões com quem é de fora; 126 / 1.903 no `main` em
  `b29e408c` — a voz do Théo (#60) junto com o Jabaquara dos Projetos (#59, outra sessão); 124 / 1.881 em `fb237638`; 123 / 1.870 em `96fcae40`; 122 / 1.855 em `e8b43738`; 121 / 1.845 em `7c50be47`; 121 / 1.834 em `20da4c37`; 121 / 1.828 em `48fd9fbe`; 121 / 1.824 em `c1fb40fb`; 120 / 1.782 em `658357f1`; 119 / 1.779 em `1ad360e2`; 117 / 1.738 em `b8a1d68b`; 104 / 1.567 em `cd02a259`, 16/09). Aceite pede **variação sobre
  base medida** («era 856, acrescento 7, espero 863») ou um número de UMA régua — nunca a coincidência entre
  duas réguas que contam coisas diferentes (`grep "it("` nunca bate com o `vitest`: 6 sítios geram vários testes).
- 🔴 **Número de aceite não arredonda.** Quando não fechar: *não explique a diferença — meça*. Eu já treinei
  um agente a arredondar por ter escrito «espero três» num `grep` que só podia dar duas.
- 🔴 **`grep` acha candidato; só a leitura do arquivo afirma defeito** (dois «defeitos» de 05/09 não existiam).
  E antes de mudar constante EXPORTADA, `grep -rn` quem a importa — testes inclusive; o `tsc` não vê isso.
- ⭐ Depois de mexer em algo, pergunte **«quantas outras têm a mesma forma?»**, não «esta ficou certa?».
- 🔴 Antes de escrever prompt ou reescrever arquivo, **leia o arquivo INTEIRO, do repositório** — em 04/09 quase
  gravei este arquivo por cima de uma cópia velha com 26 linhas a menos.
- ⚠️ Antes de levantar alarme, meça: alarme pela forma da situação produziu recuo constrangido duas vezes em 03/09.

### 1.1 🔴 A unidade de referência é RIO DAS PEDRAS

Toda medição de dinheiro (EVO, extrato, DRE, conciliação) se faz em Rio das Pedras: é a única com os dois
lados da conta. Medido em 09/09 pelo `bank_account` do EVO — Aricanduva Santander R$ 784 mil + Itaú R$ 54 mil
(em migração); Taipas **zero** no Santander, Bradesco R$ 1,17 mi (sem contraparte). Há TRÊS conexões Santander
ativas, mas conexão não é contraparte: tela de auditoria precisa do estado «esta unidade ainda não tem
contraparte bancária», senão Taipas vira «não conferido» — a confusão «não sei»/«não tem» do §3 noutra roupa.
⚠️ `bank_account` é o que está CONFIGURADO no EVO, não onde o dinheiro está — remeça antes de usar como prova.

## 2. Como o código se organiza

> **Se muda por módulo, é campo no `registry.ts` — nunca `if (modulo)`. Se muda por categoria, é campo na
> ficha da categoria (`PERFIL_FICHA`, `src/lib/legal/upload.ts`) — nunca `if (perfil)`.** Vale para aparência.

Três camadas, e confundi-las é o erro fácil: **ficha** (como a categoria se comporta, em código) · **gabarito**
(`legal_gabaritos`: quais campos, rótulo, ordem — em dado) · **conciliação** (`CAMPOS_COMPARADOS` /
`SEM_CONTRAPARTE` em `comparacao.ts`: com o que cada campo bate). Ninguém conhece campo por nome; sem gabarito,
mostre o NOME DO CAMPO. Todo campo do gabarito tem contraparte DECLARADA — dois arames de teste vigiam isso, e
quando um quebrar num prompt seu, nomeie-o e mande o agente parar se quebrar outro. Detalhes: `legal.md`.

## 3. «não sei» ≠ «não há» — e «não tem» ≠ «não sei»

- Consulta que falha vira `null`, não lista vazia. `const { data } = await …` sem `error` é sempre suspeito.
- Meia contagem é contagem errada; denominador vem do que se esperava (`legal_gabaritos`), não do que se conseguiu.
- Ausência legítima não apaga total nem vira afirmação falsa: `extra_id` nulo é «não tem»; `valorMensal` nulo com
  `extraId` é «não sei». A tela distingue as três situações.
- Texto que descreve estado: neutro ganha («Adicionar contrato»). Texto que instrui ou descreve o sistema: específico.

## 4. Banco — o que nunca

- 🔴 **Não apagar dado do banco.** Mudança direta fora de migration é dívida — registre.
- 🔴 Função nova nasce alcançável pelo navegador (`ALTER DEFAULT PRIVILEGES`): `revoke … from public, anon,
  authenticated` — **as duas metades** — e `grant` a `service_role, worker_banco`. Tabela nova: **RLS sempre**.
- 🔴 `CREATE OR REPLACE` não muda `RETURNS TABLE`; `DROP`+`CREATE` apaga a ACL. `ALTER TYPE … ADD VALUE` e o uso
  do valor são DUAS migrations. Migration são TRÊS arquivos (`.sql`, snapshot, `_journal.json`) e `update` de
  dado também é migration. Há TRÊS livros a conferir: `_journal.json`, `drizzle.__drizzle_migrations` e
  `supabase_migrations.schema_migrations` — só o último vê o que outra conversa acabou de aplicar.
- 🔴 As impressões digitais do banco (18 consultas, números de 10/09) estão em `scripts/impressoes_digitais.sql`.
  Quando policy, função ou gabarito mudar de propósito, **remeça no mesmo dia** e troque o número lá. Tudo isso
  com o porquê: `banco.md` (carrega ao tocar `supabase/`, `drizzle/`, worker).

## 5. Onde as coisas moram

| | |
|---|---|
| produção | `https://m4gestaofitness.com.br` — publicada por push no `main` (§0); função em **`gru1`** |
| projeto Vercel | `m4-repo`, time `M4 Gestao Fitness`, Pro. Preview: `m4-repo-git-<ramo>-m4-gestao-fitness.vercel.app` (302 sem login) |
| 🔴 preview para o Gustavo | **`preview.m4gestaofitness.com.br`** — serve o ramo `preview` (CNAME no Registro.br desde 10/09). É o link que se entrega, nunca o `vercel.app` do ramo (ele quer UM endereço, com a senha salva). 🔴 **Para mostrar um ramo, AVANCE o `preview`, nunca o reescreva:** `C=$(git commit-tree <ramo>^{tree} -p origin/preview -m …)` e `git push origin "${C}:refs/heads/preview"`, sem `--force` (o commit tem o conteúdo do ramo e o `preview` como pai, então o push é fast-forward). *Porquê:* em 15/10, três envios com `--force-with-lease` (commit vazio sobre o ramo) ficaram Ready na Vercel e o domínio ficou preso no deploy anterior; o primeiro envio sem reescrever moveu o domínio na hora (medido pelo ID do deploy no erro do `web_fetch_vercel_url` do conector, `dpl_HkYv…` → `dpl_H9an…`). Em 14/10 o «commit vazio que resolveu» também era, sem que ninguém notasse, um avanço sem reescrever. ⚠️ Fala com o banco de produção |
| banco | Supabase `mfksixaunpfmzbhfwqqq`, `sa-east-1`, Pro (backup diário). ⚠️ `umwcyhvhtukgknhrvvee` é o do Lovable — vivo, não é nosso |
| DNS | Registro.br (`a.sec.dns.br` · `c.sec.dns.br`), **DNSSEC ativo** — `.com.br` não sai de lá; nunca troque nameserver |
| repositório | `medeirosmoreiragustavo/m4gestaofitness`, privado |
| cofre | `M4/` — cofre Obsidian dentro do repo; git é o histórico, o repo privado é o backup. O Obsidian abre o do **clone principal**, que fica no `main`: `bash scripts/espelho_do_obsidian.sh` depois de cada merge. Regras: `cofre.md` |
| worker do OCR/extração | `~/worker-banco` no Mac, **sem git**: copie `<arquivo>.bak-antes-<coisa>-<AAAAMMDD>` antes de editar; deploy é do Gustavo |
| originais sem redação | `~/Downloads/M4_Documentos_2026-09-05_v16/` (acervo do Projeto + histórico do Lovable) — só neste Mac |

- 🔴 **Lockfile é o `bun.lock`, e mais de um lockfile é defeito grave**: um `package-lock.json` esquecido fez a
  Vercel construir produção como npm, com Tailwind diferente do testado (08/09).
- **9 variáveis na Vercel** — Config: `SUPABASE_URL`, `VITE_SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `VITE_SUPABASE_PUBLISHABLE_KEY`, `META_WA_PHONE_NUMBER_ID`; Secret: `SUPABASE_SERVICE_ROLE_KEY`,
  `RESEND_API_KEY`, `CARE_WEBHOOK_SECRET` (girado 11/09), `META_WA_TOKEN`. `SITE_URL` fica de fora de propósito;
  `TZ` é reservado — o servidor roda em UTC, toda data no servidor passa `timeZone: "America/Sao_Paulo"`.
  ⚠️ Variável nova só vale depois de reconstruir.
- **Projetos · «Entorno real (Google)» e Street View** (23/11/2026): `VITE_GOOGLE_MAPS_BROWSER_KEY` (Config, nos três
  ambientes) — chave de NAVEGADOR do Google Cloud `m4-concorrencia`, restrita por site (`m4gestaofitness.com.br`,
  `*.m4gestaofitness.com.br`, `localhost:8790`) e às APIs Map Tiles + Maps Embed. Pública por natureza; a do
  levantamento de concorrência (Places) é outra e fica só no Mac. Regras do Google em `src/lib/projetos/entornoGoogle.ts`.
- **O assessor do WhatsApp — o Théo** (`src/lib/assessor/identidade.ts`; não confundir com o Orion, a IA do
  Finance) — no ar desde 07/10, inerte até ser configurado, pede mais 8 — Config:
  `META_WA_ASSESSOR_PHONE_NUMBER_ID`, `GOOGLE_OAUTH_CLIENT_ID`; Secret: `META_APP_SECRET`, `META_WA_VERIFY_TOKEN`,
  `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_OAUTH_CLIENT_SECRET`, `CRON_SECRET`. Sem elas as rotas recusam
  tudo; a tela M4 → Conta → Théo, o assessor mostra quais faltam (só se existem, nunca o valor). No Google Cloud do
  cliente OAuth: APIs Calendar, Meet REST e Drive ligadas; `drive.meet.readonly` é escopo RESTRITO — tela de
  consentimento «Interna» (Workspace) dispensa a verificação do Google. 4 templates na Meta (nomes no painel).
  Cada pessoa pode conectar a PRÓPRIA agenda mandando «conectar minha agenda» ao Théo (só conta
  @m4gestaofitness.com.br); recado e convite a outros são uma chave por pessoa no painel (o dono sempre pode).
  🔴 **Tudo no Théo é por pessoa** (decisão de 08/10): dado de cada um, chave no painel, nunca `if dono`.
  Contatos e reuniões com quem é de FORA do M4 são uma chave assim: convite por e-mail, ou um link wa.me que a
  PESSOA manda — o Théo nunca escreve primeiro a quem não falou com ele (a Meta trata como mensagem a frio), e o
  que quem é de fora escreve nunca vai para a IA. Contato de fora com o telefone ou e-mail de alguém do M4 se
  junta ao cadastro só com «sim». ⚠️ Ação de proposta nova pede migration do CHECK — o `checks.test.ts` vigia.
- `.env` local aponta para São Paulo (6 linhas); é ignorado pelo git e `git checkout main` NÃO o toca mais.

## 6. Armadilhas gerais

- **A Vercel constrói em ~1 min.** Conferir antes disso produz relatório errado.
- 🔴 **Tela funcionando não prova qual host.** Em 08/09 o domínio mostrou o M4 inteiro — era a Lovable
  (service worker + cache de DNS do Chrome + conexões HTTP/2 abertas). Quem prova é o cabeçalho `x-vercel-id`:
  `(await fetch(location.href, {cache:'reload'})).headers.get('x-vercel-id')`. Não limpe `localStorage`.
- 🔴 **O clone é compartilhado por mais de uma conversa.** Edite e COMMITE na mesma leva; meça o `HEAD` antes e
  depois; identidade por `-c user.name/-c user.email`, nunca no `.git/config`. `index.lock` órfão de outra
  sessão (0 bytes, sem processo git) pode ser removido.
- ⚠️ **Pela ponte do Cowork** (shell Linux arm64): git só de leitura com `--no-optional-locks`; `fetch` falha;
  `vitest`/`vite build` não rodam (binário nativo). Escrita em git e testes são do Mac.
- **Medir por outro caminho não é a mesma medição** (um script sem o `regime` gravado deu 2/4 onde a tela dava 4/4).
  Diálogos, viewport, `innerText` sob splash e a ponte do Chrome: `tela.md`.

## 7. Segurança e privacidade

- 🔴 **Porteira antes de todo commit** no cofre, em migration e em config: `python3 scripts/porteira_do_cofre.py
  --staged` = ZERO bloqueio. Três vazamentos em 24 h de 11/09 e um segredo no git desde julho fizeram esta regra.
- 🔴 **A máscara que imprime é a MESMA expressão que detecta**, testada em caso sintético antes de tocar em
  arquivo real; nunca se lê `vault.decrypted_secrets`. Duas senhas passaram para a conversa por máscaras diferentes.
- O app `lovable.dev` foi **desinstalado do GitHub em 14/09** (tinha acesso a todos os repositórios e espelhava
  cada commit — medido 11/09: 97 builds depois da última mensagem). Nenhuma ferramenta externa escreve no `main`.
- Certificados `.p12` nunca saem do Mac; senha de arquivo nunca vai no nome do arquivo; segredo girado é
  segredo trocado em TODOS os lugares (Vercel + vault, worker + Fly) na mesma janela.

## 8. O registro

Ao fim de qualquer sessão que produza decisão, correção, medição, plano, bug, build, pendência, **erro do
assistente** ou lição de método: **arquivo novo** em `M4/log/AAAA-MM-DD_HHMM_assunto.md` (UTC do Mac), com
`data / titulo / estado / resumo / area / tipo` no frontmatter e corpo em bullets. 🔴 Nunca escreva em arquivo
que não criou nesta sessão — correção é arquivo novo, e redação por dado pessoal é a única exceção (com o
ponteiro na mensagem do commit). Toda decisão registra a **reversibilidade**. `estado:` congela na escrita;
quem corrige é o `M4/INDICE.md`, o único arquivo do cofre que se reescreve. Formato e porquês: `cofre.md`.

## 9. O que não se faz aqui (instruções do Gustavo)

- **Não lidar com credencial**: não criar conta, não digitar nem gerar senha, não ler segredo para dentro da
  conversa, não preencher cartão, não fazer login por ninguém. O que passa pelo chat fica no histórico.
- **Não mandar e-mail de teste.** **Não apertar «Confirmar» numa conferência** — atestar é ato de pessoa.
- **Não apagar dado do banco.** **Publicar em produção só quando ele pedir, no momento.**
- **Prompt entregue contém só o prompt**, numerado, sem comentário em volta.

## 10. Onde está o estado

Pendências, números do dia, o que está no ar — isso envelhece e **não mora aqui**. Mora em `M4/log/`, um
arquivo por sessão, e a entrada é `M4/INDICE.md` (curto): o que está aberto, os dias, os grupos de referência,
com links para os subíndices em `M4/indice/`. Leia a entrada, escolha, leia UM subíndice, abra UM arquivo.
Pesquisa que precisa de dez arquivos vai para um subagente. E `M4/lovable/` (27 MB) nunca se lê inteiro.
