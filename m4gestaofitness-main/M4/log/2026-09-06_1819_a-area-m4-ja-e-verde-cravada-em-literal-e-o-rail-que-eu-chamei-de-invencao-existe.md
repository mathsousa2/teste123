---
data: 2026-09-06 18:19 UTC
titulo: A área M4 já é verde, cravada em literal — e o rail que eu chamei de invenção existe
estado: MEDIÇÃO + SKILL CORRIGIDA, sem commit
---

## Como começou

O Gustavo abriu um mockup produzido por outra sessão (uma "área M4 acima dos módulos") e disse:
**«o code me sugeriu uma tela totalmente feia fora do padrão que o Lovable construía pra mim»**.

## O que o mockup acertou

Conferido contra `src/styles.css`, valor a valor: `--iron-0 #0c0d10`, `--iron-1 #141518`,
`--iron-2 #1d1f24`, `--iron-3 #2a2d34`, `--brand-red #b51f14`, `--brand-off #f7f4f0`,
`--radius 0.6875rem`, Montserrat + Azeret Mono. **Todos exatos.** O diagnóstico também:
`/conta` importa mesmo de `lib/finance/users.functions` e `components/finance/`, e
`--primary` é `--brand-red`, **o mesmo `#B51F14`** que `MODULES.finance.color`.

## ⭐⭐ O achado — a identidade do M4 existe, e não está no arquivo de tokens

| onde | o quê |
|---|---|
| `hub.tsx:119` | `<aside style={{ width: 60, background: "#141b17" }}>` — rail de 60 px, **verde** |
| `hub.tsx:185` | cabeçalho `background: "#16211c"` — **verde** |
| `hub.tsx:124` | quadrado M4: `#0a0a0a`, borda `#26262a`, `size-9 rounded-xl` |
| `hub.tsx:193` | primeiro nome em `color: "#4cc38a"` |
| `conta.tsx:106` | **o mesmo** `#16211c` |
| `conta.tsx` 145, 183, 193, 228… | o corpo inteiro em `text-primary` / `bg-primary` / `border-primary` |

- 🔴 **A área M4 já tem cor própria — verde — e ela está cravada em literal**, fora do
  `styles.css` e fora do `registry.ts`. Por isso o cabeçalho é verde e os botões dentro dele são
  vermelhos: **ninguém decidiu isso, foi se acumulando.** É dívida contra o próprio item
  «a tela usa token, e não cor literal?» da `design-m4`.
- ⭐ **O mockup pintou a área M4 de cinza** (`--iron-1`/`--iron-0`) porque leu o `styles.css`, e o
  `styles.css` não sabe que ela é verde. **A premissa dele — «não existe um lugar que seja do
  M4» — é falsa**: existe, só não está tokenizada.
- ⚠️ **Consequência para as opções que ele propôs:** a recomendação dele (off-white como acento do
  M4) **inventa uma identidade que já existe**, em outra cor. O conjunto de opções tem de ser
  remontado com o verde dentro.
- ⚠️ **E o verde encosta numa reserva:** `registry.ts:140` diz *«Verde no Finance é reservado a
  número positivo»*, e `--positive` é `#4cc38a` — o mesmo tom do nome no hub.

## ⚠️ Erro meu registrado — e foi o mais caro do dia

- **Acusei o rail de 60 px de ser invenção.** Medi o `AppShell.tsx`, não achei rail nenhum, e
  concluí que o app não tem rail. 🔴 **`/conta` é tela do hub, não de módulo** — e o `hub.tsx`
  tem `<aside style={{ width: 60 }}>` com os ícones. **O mockup estava reproduzindo fielmente uma
  tela que existe.**
- ⭐ **A regra que sai: o app tem DOIS CASCOS.** `AppShell.tsx` para módulo (cabeçalho fixo no
  topo, `max-w-[1400px]`); `hub.tsx` para a área M4 (rail de 60 px). **Medir um e concluir sobre o
  outro é o erro** — e desta vez os dois lados o cometeram: o mockup, ao ignorar o verde; eu, ao
  ignorar o hub.
- **Eu já tinha escrito a acusação dentro da `SKILL.md` como exemplo medido.** Foi corrigida no
  mesmo turno, antes de qualquer commit. ⚠️ Gravar como «medido» algo que veio de uma medição
  parcial é pior que não gravar: vira lei.

## O que ficou errado na crítica, e o que continua de pé

- 🔴 **Cai**: «o rail é invenção».
- **Continua**: abas na `/conta` (a tela é coluna única `max-w-[900px]`, seções empilhadas em
  `rounded-2xl border bg-card`); cartão, chip e tabela feitos à mão tendo `card`, `badge` e
  `table` prontos; **um raio só, chapado**, onde a tela real usa `rounded-2xl` na seção,
  `rounded-md` no campo, `rounded-xl` no quadrado do logo e `rounded-lg` nos ícones do rail.

## O que mudou no repositório

- `.claude/skills/design-m4/SKILL.md`: **176 → 210 linhas**, ainda **sem commit**. O bloco novo
  fecha o vão que produziu tudo isto: a skill mandava *«precisa ser renderizada»* e **nunca dizia
  onde**. Agora diz — rota descartável em `src/routes/tela-teste-<assunto>.tsx`, com os
  componentes reais; HTML à mão não é mockup, é desenho — e traz o caso dos dois cascos.
- ⭐ **A sessão que fez o mockup leu a skill** (cita ela no CSS) e seguiu bem a parte de três
  opções + recomendação. **Falhou na frase que eu não tinha escrito.** Skill não avaliada é skill
  que só cobre o que alguém já errou uma vez.
- `~/Downloads/prompt-acento-m4.md` (**100 linhas**, fora do repositório): a tarefa para o Claude
  Code refazer a proposta pelo caminho certo — quatro tratamentos da `/conta` renderizados no app,
  variável sobrescrita em wrapper, `styles.css` e `registry.ts` intocados.

## Pendências

- ⏳ **Rodar o prompt** e olhar os quatro tratamentos antes de decidir qualquer cor.
- ⏳ **Tokenizar o verde** (`--m4-*`) — mecânico, mas só depois de saber se o verde fica.
- ⏳ **Levantar todos os literais de cor** das telas do hub. Pedido dentro do prompt.
- ⏳ Commit da skill; `git push origin claude/m4-legal`; opção **B** do `papelPadrão`.

