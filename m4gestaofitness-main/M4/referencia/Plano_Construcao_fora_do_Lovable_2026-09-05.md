---
data: 2026-09-05 15:42 UTC
titulo: Plano A — tirar a construção do Lovable, mantendo a publicação nele
estado: DECIDIDO em 05/09 · começa DEPOIS do corte, nada disso hoje
area: infra
tipo: referencia
---

Decisão do Gustavo: **tirar a construção do Lovable, mas não a publicação.** O Claude Code escreve
no repositório, o GitHub sincroniza, e a Lovable só publica.

⚠️ **Nada deste plano acontece hoje.** O corte do banco é às 22:30, e a disciplina que fez o corte
ficar seguro é a mesma aqui: uma migração de cada vez.

# Por que só a construção, e não a hospedagem

Medido em 05/09:

```
createServerFn no codigo ....... 221
rotas com handler de servidor ..   2  (resend-webhook, care-notify-machine-stopped)
framework ...................... @tanstack/react-start
```

🔴 **O M4 não é site estático.** A documentação da Lovable diz que projetos dela são *«standard Vite
applications and build as static frontends»*, com saída em `dist/`. **Para o M4 isso é falso** —
seguir aquela receita quebraria 221 funções de servidor de uma vez.

Mover a hospedagem exigiria um host que rode servidor (Vercel, Netlify com functions, Cloudflare ou
**Fly**, que ele já usa e já paga pelos dois workers) e assumir pipeline, rollback, CDN, uptime,
logs, previews e DNS. É decisão de outro momento — e fica melhor informada depois de algumas
semanas construindo pelo Plano A.

# Etapa 0 — o repositório precisa estar saudável

**Sem isso, nada do resto funciona.**

- ⏳ **Reconciliar `main`**: local está **2 commits à frente** (só existem no clone do Mac) e
  **27 atrás** do `origin`. Conflito provável no `CLAUDE.md`, porque a linha do 873 nasceu num dos
  dois commits locais e o `origin` ainda diz 863.
- ⏳ **Conectar Supabase ↔ GitHub.** 🔴 Antes, registrar as **108 migrations** do repositório como já
  aplicadas em `supabase_migrations.schema_migrations` — senão o Supabase tenta aplicar todas num
  banco onde tudo já existe.

# Etapa 1 — a regra de convivência

🔴 **Dois agentes escrevendo no mesmo repositório é a colisão que já custou caro em 05/09** — um
commit levou junto a edição não commitada de outra sessão, e um número não medido entrou no
`CLAUDE.md` pela mão de quem não o mediu.

A regra, sem ambiguidade:

- **O Claude Code escreve.** Código, telas, testes, migrations.
- **A Lovable publica.** Deixa de receber pedido de mudança de código.
- ⭐ **Sessão do Claude Code em `worktree`** (a caixinha ao lado do branch, na aba Code). Cada
  sessão numa cópia isolada do repositório — resolve a classe inteira do problema na raiz.

# Etapa 2 — a skill de design do M4

**É a peça que nenhum plugin substitui.** Sem ela, qualquer ferramenta desenha bonito e fora do
padrão, e o Gustavo passa a revisar tela em vez de pedir tela.

Vai em `.claude/skills/design-m4/SKILL.md`, **extraída do que já existe**, não inventada:

| fonte | o que sai dali |
|---|---|
| `src/styles.css` | Montserrat Variable; `#B51F14` (Pantone 1805 C); `brand-red`, `brand-off`; os tokens de `--primary` |
| `src/components/ui/` | **46 componentes shadcn já instalados** — a regra é usar, não reinventar |
| as **71 rotas** | o padrão de cabeçalho de módulo, os cards de número, o gradiente de identidade por módulo (Finance vermelho, Care âmbar, Legal azul, Human roxo) |
| `CLAUDE.md` | as regras de processo que já valem |

# Etapa 3 — as ferramentas, nesta ordem

1. **shadcn MCP** — `pnpm dlx shadcn@latest mcp init --client claude`. Listar, buscar e instalar
   componentes do registro por conversa.
2. **Chrome DevTools** (plugin oficial, feito pelo Google) — dirigir o Chrome, emular celular, ler
   console com stack trace, Lighthouse, screenshot. ⭐ **É o que fecha o ciclo «mudou → viu →
   corrigiu»** que a Lovable tem.
3. **Supabase MCP** e as agent skills — `npx skills add supabase/agent-skills`.
4. **Frontend Design** (plugin oficial) — **por último, e de propósito.** Ele é opinativo e empurra
   para tipografia inusitada e assimetria: ótimo para página nova, perigoso para um sistema com 71
   telas coerentes. Só entra depois que a skill do M4 existir, para obedecer a ela.

# Etapa 4 — o primeiro trabalho de verdade

Uma tela pequena, **modo Manual**, com diff revisado antes de aplicar. Candidatas naturais, das
pendências já registradas:

- o `p-0` dos quatro diálogos
- o «R$ 0,00/mês» da Aricanduva
- a tela que rotula `extracao_status='erro'` como «na fila»

# Etapa 5 — como saber se funcionou

Critérios de aceite, medidos e não sentidos:

- a tela saiu **dentro** do padrão, sem retoque de identidade?
- `bun run test` continua passando, e o número bate com o do `CLAUDE.md`?
- o diff foi **pequeno e legível**, ou veio refatoração que ninguém pediu?
- as impressões digitais do §7 continuam iguais quando não era para mudar nada?

# A volta atrás

Trivial: **parar de pedir front ao Claude Code e voltar a pedir à Lovable.** Nada de
infraestrutura muda neste plano — por isso ele é o passo certo antes de pensar em hospedagem.

# Pendências que este plano depende

- ⏳ O corte do banco (hoje, 22:30)
- ⏳ Reconciliar `main` e conectar o GitHub
- ⏳ Escrever a skill de design do M4

