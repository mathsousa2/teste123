---
data: 2026-09-14 15:11 UTC
titulo: Faixas por parcela em produção — merge ec41ab9d, deploy medido pela digital do CSS, e o aporte corrigido pela tela
estado: PUBLICADO (ec41ab9d no main às 14h29 UTC, empurrado pelo Gustavo) e APLICADO (aporte e659e644 com 5 parcelas e faixas, 14h34 UTC); CLAUDE.md remedido em 2d57631a
resumo: a feature «parcelas com valores diferentes» (faixa por número de parcela em `meta.faixas`) entrou no main por merge de plumbing conferido em pasta limpa (94 arquivos / 1258 testes, sem conflito) e o deploy foi provado pela classe CSS que só existe na linha de faixa; o Gustavo corrigiu o aporte pela tela nova — 5 parcelas, `[1→49.862,81, 5→27.158,76]`, meta antigo intacto — e o cabeçalho de Investimentos subiu exatamente 27.158,76 (2.927,40 → 30.086,16); dois erros meus (vigiar o chunk errado 6 min; diff imprimindo segredo), e o registro 7808062d que diz «o merge não aconteceu» está errado — aconteceu minutos depois
area: finance
tipo: registro
---

## O que esta sessão fechou (14/09, com a fonte)

- **Merge `ec41ab9d`** do ramo `parcelas-com-valores-diferentes` no `main`, autorizado pelo Gustavo às
  14h29 UTC. Feito por plumbing (`merge-tree` → `commit-tree` → `push <sha>:refs/heads/main`), sem `checkout`
  em nenhuma árvore de trabalho — o `checkout` era a armadilha medida em 10/09 (git troca arquivo ignorado
  sem avisar). **O push foi barrado pelo classificador do auto mode** («Production Deploy») apesar do «sim»
  em chat; o Gustavo rodou o comando no terminal. É o botão dele, e a regra do harness está certa.
- Árvore do merge (`d8908f66`) conferida em pasta limpa ANTES do push: `git archive` → `bun install
  --frozen-lockfile` → `tsc` limpo → **94 arquivos / 1258 testes**. `main` sozinho estava em 92/1219; a
  variação (+2, +39) é exatamente os dois arquivos de teste do ramo. Arame do §0: `routeTree.gen.ts` com
  zero `tela-teste`.
- **Deploy provado pela digital, não pelo hash de um chunk qualquer**: `index-DxQuzT6X.js` e
  `styles-B2nHZNoI.css` novos, e a classe `grid-template-columns:auto 64px auto 1fr auto` — que só existe
  na linha `a partir da [N] → [valor]` — **está no CSS servido** em `m4gestaofitness.com.br`. Bundle e
  chave publicável apontam para São Paulo, `role anon`. ⭐ **Primeiro build de produção sem `.env` no
  repositório** — passou; as `VITE_*` da Vercel bastam, como o `loadEnv` e o preview já tinham medido.
- **O aporte foi corrigido PELA TELA, pelo Gustavo** (14h34 UTC) — caminho real da feature, como
  recomendado. Medido no banco depois: `installments_total` 5, `meta.faixas`
  `[{desde 1, valor 49862.81}, {desde 5, valor 27158.76}]`, `monthly_value` 49.862,81 (parcela 1), início
  mai/2026 intacto, e **o `meta` anterior sobreviveu byte a byte** (`tipo`, `destino`, `retorno`,
  `era_kind`, `finalidade`, `reclassificado_em`) — o `mesclarMeta` fez o serviço. Ele ancorou em
  «parcela 4 · agosto» (`refMonth 7`); produz o mesmo início que «5 · setembro». Não é defeito.
- A 5ª parcela caiu em **setembro/2026** — informação do Gustavo. Os 27.158,76 **não existem em nenhuma
  das três contas Santander** (cobertura 01/09/2025–09/09/2026); a 4ª (agosto) também não aparece como
  boleto Life Fitness. Ambas continuam sem conciliação no extrato.
- `notes` do aporte ganhou uma linha **acrescentada** (14h47 UTC, `update` com guarda de idempotência):
  «CORRIGIDO em 14/09/2026: são 5 parcelas, não 4. A 5ª caiu em setembro/2026 e é de R$ 27.158,76 (resíduo).
  Total do contrato R$ 226.610,00.» O texto de 10/08 ficou como histórico. Só `notes` mudou — comparei o
  jsonb inteiro antes e depois.
- **`CLAUDE.md` remedido em `2d57631a`**: a linha dizia 92/1219 (medida em `915122fc`, 10/09); agora
  **94 / 1258, medida em `324d1933`** — os 14 commits do PR #3 não tocaram `src/` nem config, e a medição
  em pasta limpa confirmou. Terceira vez que essa linha fica defasada em exatamente os arquivos do ramo
  que acabou de entrar.

## Medições que valem guardar

- O cabeçalho «total mensal» de Investimentos · Rio das Pedras foi de **R$ 2.927,40** (09/09, aporte
  inativo em setembro com 4 parcelas) para **R$ 30.086,16** (14/09): diferença de **exatamente 27.158,76**.
  É o `effectiveMonthlyValue` corrigindo 21 chamadas em 8 arquivos com uma mudança só — como o desenho
  previa. A lista imprime «Parcela 4/5 · valores variáveis · faltam 1 · saldo R$ 27.158,76 · quita
  Set/2026»; o saldo antigo (`restantes × valor`) diria 49.862,81.
- **Bundle idêntico não prova build nova.** Quando a mudança é só markdown, dois deploys produzem o mesmo
  bundle e a URL do ramo continua servindo 200 mesmo se a build nova falhou. Quem prova é o status check do
  commit no GitHub (2/2, medido em 10/09 para `da008da9`). Quando a mudança toca `src/`, a digital é o
  chunk que ela toca.

## ⚠️ Erros do assistente

1. **Vigiei o chunk errado por seis minutos.** Esperei o hash de `client-*.js` mudar para declarar o deploy
   no ar — mas `client.ts` é o cliente do Supabase, que eu não toquei. Ele não tinha por que mudar. Peguei
   olhando a lista inteira de assets e depois a classe CSS específica. A digital de um deploy é o chunk que a
   mudança toca, não o que se lembra de cabeça.
2. **Um `diff` imprimiu o valor antigo do segredo do webhook do Care** — a máscara cobria a palavra
   `secret`, não o hex de 64 caracteres ao lado. Terceira vez entre as duas sessões que a ferramenta de
   conferência expôs o que conferia (sed sem `\b` em 10/09; página de commit do GitHub em 10/09; isto).
   A porteira já carrega a regra certa: *a expressão que detecta é a mesma que esconde*, e mascarar qualquer
   token de 20+ caracteres tenha régua ou não. Eu não a usei.
3. Em 10/09, `get_page_text` na página de commit do GitHub trouxe o lado «antes» de um diff redigido para a
   conversa. Para status check, usar `find` no elemento — nunca o texto da página.

## 🔴 Correção a outro registro (arquivo novo, como o §8 manda)

- **`7808062d` — «Registro de 14/09: o merge não aconteceu — o classificador bloqueou o push para o main»
  está factualmente errado.** O classificador bloqueou o push *pelo Claude*; o Gustavo rodou o comando
  minutos depois, e `ec41ab9d` é ancestral de `324d1933` — o próprio PR #3 nasceu em cima dele. O que não
  aconteceu foi o push pela minha mão; o merge aconteceu.

## Pendências

- 🔴 **Segredo do webhook do Care** (`CARE_WEBHOOK_SECRET`) em `supabase/migrations/20260721210230_….sql`
  desde 21/07, redigido na árvore em `1366b0dd`. **Redigir a árvore não tira o segredo da história** —
  só a **rotação** na Vercel e em quem assina o webhook fecha isso. E a migration agora grava literalmente
  `'[segredo redigido]'`: num banco reconstruído pelas migrations, o webhook nasce com esse texto como
  segredo e falha em silêncio. Vale ler do vault, ou falhar alto.
- Andaime `src/routes/tela-teste-parcelas-variaveis.tsx` (31 KB, ignorado pelo git) ainda no clone
  principal — `rm` do Gustavo. O do worktree foi apagado, e o worktree `parcelas-variaveis` removido
  (`main` local conferido igual a `origin/main` depois: nada perdido).
- Ramo `parcelas-com-valores-diferentes` já mergeado, pode ser apagado local e remoto.
- `CLAUDE.md`: talvez a linha da suíte deva parar de carregar número e dizer só a régua
  (`bunx vitest run --root . --dir src`) — ficou defasada três vezes em cinco dias, sempre em exatamente
  os arquivos do ramo que entrou.
