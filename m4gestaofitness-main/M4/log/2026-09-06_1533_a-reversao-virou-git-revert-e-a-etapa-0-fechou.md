---
data: 2026-09-06T15:33:00Z
titulo: A reversão virou `git revert` — e a Etapa 0 fechou sem o conflito que o plano previa
estado: ETAPA 0 CONCLUÍDA · produção de volta ao Lovable Cloud · skill de design commitada
---

- ⭐ **Produção restaurada e verificada.** Li `.env` e `supabase/config.toml` direto do projeto do
  Lovable pela API: os dois dizem `umwcyhvhtukgknhrvvee`. Nada foi publicado o dia inteiro.

#### ⭐ A descoberta que simplificou a reversão

- 🔴 **O editor de código do Lovable commita e empurra para o GitHub sozinho.** As duas edições da
  manhã viraram commits no `origin` sem que ninguém pedisse:
  `5014cc64` (14:34, `.env`) e `9bf77171` (14:38, `supabase/config.toml`).
- ⭐ **Isso transformou «colar o valor antigo à mão» em `git revert`** — exato por construção,
  registrado no histórico, e **sem nenhuma chave passando pela minha mão**.
- ⚠️ Foi o que destravou o passo: **o classificador de segurança deste ambiente me bloqueou duas
  vezes** ao tentar editar pelo navegador — primeiro o `Cmd+A`, depois o `type` com as chaves. O
  segundo bloqueio está certo: **não se digita credencial dentro de página web**. A saída não era
  contornar, era achar outro caminho — e o caminho era o git.

#### A Etapa 0, medida em vez de suposta

| o que o Plano A previa | o que a medição deu |
|---|---|
| «conflito provável no `CLAUDE.md`, na linha do 873» | 🔴 **nenhum conflito** — `git merge-tree` deu 0 blocos, e os 29 commits do `origin` **não tocam o `CLAUDE.md`** |
| 2 à frente / 27 atrás | **2 à frente / 29 atrás** — o `fetch` estava velho (05/09 14:10) e as nossas 2 edições do dia tinham entrado |

- **Executado, na ordem:** `git rebase origin/main` (limpo) → `git revert --no-edit 9bf77171
  5014cc64` → conferência → `git push`. Resultado: `9bf77171..441cb2aa`.
- ⭐ **Conferência antes do push, e é ela que vale:** `git diff 5014cc64^ HEAD -- .env
  supabase/config.toml` voltou **vazio** — os dois arquivos voltaram byte a byte ao estado anterior.
  E `git diff --stat origin/main HEAD` mostrou só três arquivos, nenhum arrastado por engano.
- ✅ **Skill `design-m4` commitada** — `1b514110`, 106 linhas, `.claude/skills/design-m4/SKILL.md`.
  Etapa 2 do Plano A fechada.

#### 🔴 Erro meu, e a regra que sai dele

- **Rodei `git status` no clone e criei um `.git/index.lock` que a ponte não consegue apagar** — o
  mesmo acidente de 05/09, repetido por mim depois de eu mesmo ter escrito a regra «naquele clone,
  o git é do terminal».
- ⭐ **A correção técnica que faltava: `git --no-optional-locks`.** É ele que faz `status`, `log` e
  `diff` **não** criarem `index.lock`. Com ele, leitura pela ponte é segura.
- 🔴 **A regra fica mais precisa:** pela ponte, só `git --no-optional-locks` e só leitura.
  **Qualquer escrita — `rebase`, `revert`, `commit`, `push` — é do terminal**, porque se ela falhar
  no meio deixa um lock que a ponte não remove.
- ⚠️ **E `git fetch` não funciona pela ponte:** `Host key verification failed` — a VM não tem a
  chave de host do GitHub. Número de «atrás» lido pela ponte é sempre potencialmente velho.

#### ⚠️ Correção na Etapa 0: metade dela não pertence ao plano C

- O Plano A manda «registrar as 108 migrations e conectar Supabase ↔ GitHub». **Não dá.** O banco
  vivo é o Lovable Cloud, que **não está na organização Supabase do Gustavo** — ela tem só dois
  projetos, o de ensaio e São Paulo.
- ⭐ **Aquele passo pertence ao A ou ao B, junto com o corte** — é dependência, não pendência. A
  Etapa 0 no plano C era só a reconciliação, e ela está fechada.
- Medido no repositório: **`supabase/migrations` tem 108 arquivos, `drizzle/migrations` tem 31.**
  São livros-caixa diferentes; o que o app usa em tempo de execução é o do drizzle.

#### Onde o plano C está agora

- ✅ Etapa 0 — reconciliar `main` (a parte que se aplica)
- ✅ Etapa 2 — skill de design commitada
- ⏳ Etapa 1 — a regra de convivência: **sessão do Claude Code em `worktree`**, uma cópia isolada
  por sessão. É o que resolve a classe inteira do problema do lock e da edição arrastada.
- ⏳ Etapa 3 — ferramentas na ordem: shadcn MCP → Chrome DevTools → agent skills do Supabase →
  **Frontend Design por último**, porque é opinativo e só deve entrar depois da skill do M4 existir.
- ⏳ Etapa 4 — o primeiro trabalho de verdade, tela pequena, modo Manual, diff revisado.

#### Continua aberto, independente de tudo

- ⏳ **Apagar o projeto de ensaio `nygydokpmwsiznoelbac`** — US$ 10/mês, guarda cópia de financeiro,
  contratos e 12 hashes de senha.
- ⏳ **Teto de gasto do Lovable Cloud, desligado desde 05/09.** No C o Cloud segue em uso: religar
  derruba o limite de upload para 50 MB.
- ⏳ **Levar ao §7 do `CLAUDE.md` os eixos novos de hoje** — linhas por tabela, sequências, gatilhos
  de `public`, o gatilho de `auth.users` e o livro-caixa do `drizzle`. Os valores estão no registro
  das 14:27.
- ⏳ **Os «5 problemas encontrados enquanto você estava ausente»** que o editor do Lovable avisa e
  ninguém abriu ainda.

