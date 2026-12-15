---
data: 2026-09-06 21:58 UTC
titulo: A varredura das 73 rotas desmentiu três coisas que a skill afirmava — e a skill virou régua, não gaiola
estado: MEDIDO E CONFERIDO · SKILL REESCRITA, sem commit
---

## O que entrou

Outra sessão varreu `src/routes` e `src/components` inteiros — **sem amostragem** — e entregou o
resultado como seção pronta para colar na `design-m4`. O Gustavo perguntou o que eu achava.
**Conferi número por número antes de responder.**

## O que bateu com a minha medição independente

| afirmado | conferido |
|---|---|
| `text-primary` **195** · `border-primary` **129** | ✅ exato |
| `ghost` 57 · `destructive` 7 · `secondary` 6 · **`default` 1** | ✅ exato (`outline` deu 114, não 115) |
| `text-sm` 730 · `text-[11px]` 699 · `text-xs` 688 | ✅ exato |
| **21 telas de produção montam o próprio casco** | ✅ exato |
| `AppShell` usado por **UMA** rota (`_authenticated/route.tsx`) | ✅ exato |
| `--border` `#2a2d34` contra `--card` = **1,32:1** | ✅ recalculei por conta própria |
| Care **9,01** · Legal **5,16** · Finance **2,76** sobre `--card` | ✅ recalculei |
| `rounded-2xl` está **fora** do `--radius` | ✅ `sm/md/lg/xl` saem de `calc()`; o `2xl` é o 1rem do Tailwind |
| a skill dizia «62 arquivos já fazem isso» (mono) | ✅ está lá, linha 149, e é falso |

⭐ **Duas medições independentes, feitas por caminhos diferentes, com dezenas de números — e uma
divergência só.** É a primeira vez nesta frente que um levantamento chega nesse nível.

## ⚠️ A divergência, e o que ela revela

A lista dos «27 componentes nunca usados» tem **quatro entradas erradas**: `separator`,
`skeleton`, `toggle` e `tooltip` são importados por **um arquivo cada**. No lugar deles, a lista
omitiu `avatar`, `badge`, `table` e `tabs`.

🔴 **Esses quatro só passaram a ser usados hoje — pelos andaimes.** Ou seja: o levantamento diz
«medido em `0e5c43ef`», mas contou **três rotas descartáveis não rastreadas** que não estão
naquele commit. O número certo é **23 usados e 23 nunca usados**, e usar `separator` não é
estrear nada.

⭐ **A lição:** «medido em `<commit>`» só é verdade se a árvore estiver limpa. Havia três
arquivos `??` no `git status` na hora da varredura.

## As três coisas que a skill afirmava e são falsas

1. 🔴 **«O app tem TRÊS cascos».** Escrito por mim hoje às 18:40, depois de eu já ter corrigido
   «dois» para «três» no mesmo dia. A varredura completa diz **cinco famílias** — autenticado
   (`AppShell`) · área M4 (`hub.tsx`) · Care público · Ferramentas · entrada. ⭐ **Errei a mesma
   coisa três vezes seguidas, em escalas diferentes**, e cada vez logo depois de escrever que
   generalizar de amostra era o erro.
2. 🔴 **«62 arquivos já fazem isso»** (mono com `tabular-nums`). Falso. Só o Finance cumpre; Care
   e Legal usam a mono e esquecem o `tabular-nums`; **a área M4 não usa mono em lugar nenhum** —
   e o `HeroStat` do `hub.tsx`, «Unidades 3», é `font-display font-bold`. **A primeira tela do
   app é a que mais destoa.**
3. ⚠️ **«a paleta própria é do BTS».** É do BTS **em terceiro lugar**: `care.equipamentos.tsx`
   tem 43 cores literais, `finance/unidades.tsx` e `finance/portal.tsx` 16 cada, o BTS 11.

## ⭐ O achado técnico que vale mais que todos

🔴 **`--primary` não serve como cor de texto.** `#b51f14` sobre `--card` dá **2,76:1** — reprova
em 4,5:1 e reprova até no 3:1 de borda. **É a única das cinco cores de módulo que reprova**
(Care 9,01 · Supply 7,12 · Human 6,71 · Legal 5,16).

⚠️ **Como fundo não há problema** — `bg-primary` com `--primary-foreground` off-white dá 6,04:1.
⭐ **É por isso que o defeito durou:** os botões cheios sempre pareceram bem, enquanto as 195
ocorrências de `text-primary` e as 129 de `border-primary` espalhavam a reprovação pela tela.

**A saída, medida na tela renderizada:** a cor do módulo vai para o **fundo**, o texto fica em
`--foreground`, via `color-mix(in srgb, <cor> 18%, var(--card))`. Pior caso **9,88:1**; o Finance
sai de 2,76 para **15,15:1**.

## A decisão do Gustavo — e ela muda a natureza do arquivo

> «eu não quero que isso limite a criação, quero que seja uma régua apenas, para a parte criativa
> não ficar limitada.»

⭐ **Aceita, e ela estava certa antes de o problema aparecer.** 208 linhas de contagem coladas
numa skill viram cota sem ninguém pedir. A skill passa a marcar **duas espécies**:

- 🔴 **TRAVA** — poucas, absolutas, nenhuma é gosto: contraste, `prefers-reduced-motion`, o
  registro como fonte única, não reescrever componente pronto, não inventar paleta. **Não limita
  criação: limita defeito.**
- 📏 **RÉGUA** — todo o resto. **Sair é permitido; sair calado é que não.**

⭐ **O argumento que fecha:** o mockup de 06/09 não foi recusado por ser criativo — foi recusado
por ser diferente **por acidente**. Cinza onde o app é verde, um raio chapado onde existem
quatro, cartão e tabela refeitos à mão tendo os prontos. **Ninguém escolheu nada daquilo.** A
régua não impede o novo: faz o novo **aparecer como escolha em vez de erro**. Sem ela, toda
diferença parece defeito — inclusive as boas. O `#6c9d87` é a prova pelo avesso: hex que não
existe no app, defendido por construção — legítimo sob régua, proibido sob gaiola.

⚠️ **E as contagens saem do arquivo de regra.** «730 ocorrências de `text-sm`» é verdade num
commit e mentira no seguinte. **A regra é «a faixa de trabalho é 10 a 14 px e nada a 16»; o 730
é a prova, e prova mora aqui.**

## O que mudou no repositório

`.claude/skills/design-m4/SKILL.md`: **235 → 355 linhas**, ainda **sem commit**.

- seção nova no topo: **«Como ler este arquivo — trava e régua»**, com a permissão de saída
  escrita por extenso e a proibição de contagem dentro do arquivo;
- «três cascos» → **cinco famílias**, com a tabela de onde copiar cada uma;
- o «62 arquivos» → a regra + quem cumpre e quem não;
- `# Contraste` ganhou a **trava do `--primary` como texto** e o padrão `color-mix`;
- `# Componentes`: «instalado» ≠ «padrão da casa», e `<button>` cru como dívida medida;
- `# Forma e destaque`: o degrau do `rounded-2xl` fora do token;
- seções novas: **Densidade**, **Botão**, **Os valores para copiar** — as três marcadas 📏 régua;
- `# Antes de entregar` ganhou o sexto item: *saiu da régua? disse qual e por quê?*
- e a regra que fecha o assunto do dia: **ler o código alcança mais que abrir a tela para
  estado** (vazio, erro, permissão negada) — **mas não substitui renderizar para o que é
  geométrico**. Em 06/09 o `tsc` passou e a página quebrou mesmo assim.

## Pendências

- ⏳ **Commit da skill** — a árvore tem a skill modificada e **três andaimes não rastreados**
  (`acento`, `area`, `pessoas`), um deles escrito por outra sessão.
- ⏳ A decisão do acento da área M4 (C ou D) continua aberta; o `--primary` como texto reprova
  **em qualquer uma delas**, então esse conserto não depende da escolha.
- ⏳ **`registry.ts:155` diz `rolesTable: "profiles.role"`** e a coluna não existe — o papel mora
  em `user_roles.role`. E `rolesTable` **não é lido por nada** no app.
- ⏳ **O papel do Care e do Legal é por unidade** (`unit_id`): a matriz de acesso tem uma dimensão
  a mais do que a desenhada.
- ⏳ Pergunta 4 à Lovable — se `#16211c`/`#141b17` foram identidade ou sobra — segue sem resposta.

