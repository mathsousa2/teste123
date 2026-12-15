---
data: 2026-09-15 18:35 UTC
titulo: Calculadora BTS — estacionamento definido sem vaga informada passa a entrar na conta, dividido em partes iguais (R$ 2.112.000 que ficavam de fora); régua 94/1258 → 95/1273
estado: NÃO no main — ramo `bts-estacionamento-rateio-igual`, 1 commit à frente de `origin/main` (643497ab sobre 4ebfe309); tela NÃO medida (rota exige login)
resumo: «Tem estacionamento» com área e custo mas nenhuma vaga por player zerava a obra do estacionamento e só avisava — «não sei» virando «não tem»; o motor agora divide a área em partes iguais entre os players e o custo segue as vagas (480 m² e R$ 1.056.000 por player na simulação de 15/09); 15 testes novos sobre a simulação medida em produção, 12 falham no motor antigo; commit 643497ab no worktree `bts-estac`, push é do Gustavo
area: ferramentas
tipo: registro
---

# Calculadora BTS — o estacionamento que estava definido e não entrava na conta

## O que o Gustavo viu (produção, 15/09, `/ferramentas/bts`)

- Simulação com dois players: **Academia Gaviões** (1.620 m² construídos, ocupa 660 m²) e **Farmacia** (300 m², ocupa
  300 m²); terreno 1.375 m² a R$ 4.000.000; obra Shell R$ 2.200/m²; **estacionamento ligado, subsolo, 960 m² a
  R$ 2.200/m²** — e o campo «Estacionamento» dos dois players em 0.
- O resultado dizia: «Estacionamento ligado, mas nenhum player tem vagas — o custo da obra do estacionamento não está
  entrando na conta». Investimento total Shell R$ 8.224.000 = terreno 4.000.000 + obra 4.224.000. **Os R$ 2.112.000 da
  obra do estacionamento (960 × 2.200) estavam fora.**
- Pergunta dele: se a área e o custo já estão definidos, por que não entra? Proposta: quando ninguém informou o m² por
  player, dividir igualmente entre os players.

## O que o código fazia (medido em `src/lib/tools/bts.ts`, `calcularBts`, base 4ebfe309)

- `somaEstac = Σ p.estac`; `obraEstacTotal = somaEstac > 0 ? área × custo : 0`. Com todo `estac` em 0 o custo era
  descartado inteiro e a flag `estacSemPlayer` acendia o aviso âmbar. O rateio, quando existe, é proporcional às vagas
  (m²) de cada player — texto de apoio da própria tela.
- É exatamente a confusão do §3 do CLAUDE.md: campo não preenchido («não sei») tratado como «não tem».
- Nenhum teste cobria o motor: `src/lib/tools/` tinha zero arquivos de teste.

## A mudança (commit `643497ab`, ramo `bts-estacionamento-rateio-igual`, worktree `.claude/worktrees/bts-estac`)

- **Motor:** com `temEstac`, área > 0 e nenhuma vaga informada em nenhum player, a área do estacionamento é dividida em
  partes iguais (`areaEstacTotal / players.length`) e atribuída a cada player como `estac`; o custo segue as vagas
  como sempre — uma regra só, não duas. `estacSemPlayer` sai; entra **`estacIgualPorPlayer: number | null`** (o m² por
  player quando assumido; `null` quando não se aplica).
- Uma vaga informada em QUALQUER player desliga a suposição (quem informou leva o rateio, como antes). Player sozinho
  leva tudo (960 m², R$ 2.112.000) — mesma lógica que o terreno já tinha. Térreo assumido ocupa o terreno (na simulação
  de 15/09 daria 1.920 m² num terreno de 1.375 → o aviso «excede terreno» acende, e é verdade).
- **Tela:** o aviso âmbar vira nota neutra com os números assumidos («os 960 m² do estacionamento foram divididos em
  partes iguais: 480 m² e R$ 1.056.000 de obra por player. Preencha as vagas para mudar o rateio»); o campo
  «Estacionamento» do player mostra o rateio igual como placeholder e a dica «vazio = rateio igual (480 m²)» — o mesmo
  idioma do `CampoOpcional` («vazio = herda o padrão do projeto»); o texto de apoio da seção ganha a frase «Sem vaga
  informada, a área é dividida em partes iguais». O dado gravado NÃO muda: o `estac` do player continua 0 no
  `proj_projetos`; a suposição é calculada, nunca copiada — se a área total mudar, o rateio acompanha.
- **PDF, PNG e texto** já liam `p.estac` do RESULTADO (`r.players`), não da entrada: passam a mostrar 480 m² por player
  e «+ estac.» na obra sem nenhuma linha alterada. Conferido nos três (`btsExport.ts:149`, `btsPng.ts:442`,
  `BtsPropostaPrint.tsx:458`).

## Os números da simulação de 15/09 com a regra nova (calculados pelo motor, nos testes)

- Gaviões: investimento **R$ 6.314.000 → R$ 7.370.000** (+1.056.000 de estacionamento); área locada 1.620 → 2.100 m².
- Farmacia: **R$ 1.910.000 → R$ 2.966.000**; área locada 300 → 780 m². ⚠️ A parcela de estacionamento da Farmacia
  (R$ 1.056.000) é MAIOR que a obra da loja dela (R$ 660.000) — é o que «igual» significa entre um player de 1.620 m²
  e um de 300 m².
- Total Shell: **R$ 8.224.000 → R$ 10.336.000**. O aluguel de cada player segue a taxa dele sobre o investimento novo.
- Alternativa não implementada, uma linha no motor se o Gustavo preferir: ratear pela mesma chave do terreno
  (`pctTerreno`, 68,8 % / 31,3 % → Gaviões 660 m², Farmacia 300 m²) ou pela construção (84,4 % / 15,6 %).

## Régua

- Base medida no worktree limpo (4ebfe309): `tsc` 0 · **94 arquivos / 1258 testes** · `grep -c tela-teste routeTree` 0.
- Depois: `tsc` 0 · **95 / 1273** (= 94 + 1 arquivo, 1258 + 15 testes, sem arredondar) · `bun run build` sai 0.
- Os 15 testes (`src/lib/tools/__tests__/bts.test.ts`) usam a simulação de produção como fixture e ancoram a base
  (6.314.000 / 1.910.000 / 8.224.000) antes de medir o estacionamento. **Rodados contra o motor antigo: 12 falham,
  3 passam** — os testes medem a mudança, não fecham por construção.
- O commit foi extraído com `git archive 643497ab | tar -x` numa pasta limpa, `bun install --frozen-lockfile`, e lá:
  `tsc` 0 · 95/1273.

## O que NÃO foi medido

- 🔴 **A tela.** `/ferramentas/bts` exige login (`beforeLoad` → `/auth`) e o §9 não me deixa logar. A nota, o
  placeholder e a dica estão só provados pelo `tsc` e pelo build. Medir depois do push: preview
  `m4-repo-git-bts-estacionamento-rateio-igual-m4-gestao-fitness.vercel.app`, logado, abrir a simulação
  Gaviões + Farmacia e ler duas vezes: investimento total R$ 10.336.000, nota cinza no resultado, placeholder «480» nos
  dois campos de estacionamento; depois PDF e PNG com «Estac. 480 m²».
- Projetos gravados com estacionamento ligado, área > 0 e vagas em 0 **mudam de número** ao abrir (é o objetivo). Não
  contei quantos há em `proj_projetos` com `ferramenta='bts'` — medir antes do merge se importar.

## Reversibilidade

- Código: `git revert 643497ab` devolve o comportamento antigo (custo fora + aviso). Nenhum dado gravado mudou de forma;
  nenhuma migration. Porta, não alçapão.

## Erro do assistente

- Nenhum que tenha custado. Um `timeout 300` no macOS (não existe, saída 127) — refeito sem ele. A primeira mensagem
  da sessão veio sem pedido; respondi com o que o código mostrava (o cartão de player só-Shell imprime a linha «Turn
  Key» com o mesmo valor, `ferramentas.bts.tsx:1808`, de propósito em `custoNoCenario`) e esperei — isso continua em
  aberto, não é defeito confirmado, é leitura estranha.

## Medido no preview da Vercel (21:50 UTC pelo relógio do Mac, depois do push do Gustavo)

- Preview `m4-repo-git-bts-estacionamento-rateio-igual-m4-gestao-fitness.vercel.app/ferramentas/bts`, aba aberta pela
  ponte do Chrome, login feito pelo Gustavo na própria aba (a sessão do Supabase é por origem — o preview não herda a
  de produção). Host provado: `x-vercel-id: gru1::gru1::ncbx9-…`.
- Projeto **Vila Prudente · Opção D** (Gaviões + Farmacia, estacionamento 960 m² subsolo, vagas em 0), lido DUAS vezes
  (`innerText` inteiro e depois o DOM por JS), os dois iguais:
  - Investimento total Shell **R$ 10.336.000** · Turn Key R$ 11.632.000 · «terreno R$ 4.000.000 + obra R$ 6.336.000».
  - Aluguel/mês **R$ 109.504** · Turn Key R$ 120.147 · R$ 38/m² · 2.880 m² (a área locada inclui as vagas).
  - Barra: Terreno 38,7 % · Obra loja 40,9 % · **Obra estac. R$ 2.112.000 (20,4 %)**.
  - Nota: «Nenhum player tem vaga informada — os 960 m² do estacionamento foram divididos em partes iguais: 480 m² e
    R$ 1.056.000 de obra por player. Preencha as vagas para mudar o rateio.» O aviso antigo («não está entrando na
    conta») não aparece.
  - Gaviões R$ 58.684/mês · investimento R$ 7.370.000 (terreno 2.750.000 + obra 4.620.000) · TK R$ 69.328.
    Farmacia R$ 50.819/mês · R$ 2.966.000 (1.250.000 + 1.716.000) · R$ 65/m².
  - Os dois campos «Estacionamento» dos players: `value ""`, `placeholder "480"`, dica «vazio = rateio igual (480 m²)».
  - «Notas / texto»: «Academia Gaviões: 1.620 m² · ocupa 660 m² + estac 480 m² · 68,8% do rateio», «Farmacia: 300 m² ·
    ocupa 300 m² + estac 480 m²», «Obra: 1.920 m² × R$ 2.200/m² + estac. = R$ 6.336.000», «Investimento total:
    R$ 10.336.000» — a exportação seguiu sem mudar linha.
  - A lista de opções do projeto já mostrava a Opção D em R$ 10.336.000 · R$ 109.504/mês · cap 13,5 % · TK R$ 120.147.
- NÃO testei digitar uma vaga no preview: a opção salva sozinha («Alterações salvas automaticamente») e isso mudaria o
  dado dele. O caminho «vaga informada desliga a suposição» está provado só pelos testes.

## A interação, testada no preview a pedido do Gustavo («então teste e caso dê certo nós publicamos», medido até 22:00 UTC)

- Duplicei a Opção D pelo menu «Duplicar» do próprio app (virou «Opção E», 10 opções) para não tocar no dado dele; no
  fim apaguei a Opção E pelo «Excluir» → «Apagar» (diálogo nomeava «Opção E»); a lista voltou a 9, Opção D intacta em
  R$ 10.336.000. É o único dado que criei e apaguei — o dele não foi editado.
- Na Opção E, lendo o DOM depois de cada passo:
  - **720 na Gaviões, Farmacia vazia** → suposição desliga: placeholders voltam a «0», dica some, nota some; Gaviões
    R$ 8.426.000 (obra 5.676.000 = 3.564.000 + 2.112.000 inteiros), Farmacia R$ 1.910.000 (obra 660.000); total segue
    R$ 10.336.000; aluguéis R$ 67.093 / R$ 32.726.
  - **720 / 240** → 75 % / 25 %: Gaviões R$ 7.898.000 (obra 5.148.000), Farmacia R$ 2.438.000 (obra 1.188.000);
    aluguéis R$ 62.888 / R$ 41.773.
  - **os dois limpos** → suposição volta: placeholder 480, dica, nota, R$ 7.370.000 / R$ 2.966.000, R$ 58.684 / 50.819.
  - **Térreo** → ocupação 1.920 de 1.375 m² (139,6 %), aviso «Os players ocupam 1.920 m², mais que os 1.375 m² do
    terreno», rateio do terreno 59,4 / 40,6 (1.140 / 780 m²), terreno R$ 2.375.000 / 1.625.000; total R$ 10.336.000.
    De volta a Subsolo: igual ao anterior.
  - **«Tem estacionamento» desligado** → os números da tela dele de hoje, ao real: R$ 8.224.000, 6.314.000 / 1.910.000,
    R$ 50.276 / 32.726, sem nota, sem «Obra estac.». Religado → R$ 10.336.000 de novo.
- Os números batem um a um com os 15 testes — a tela e o motor dizem a mesma coisa.
- Método: o `<select>` do tipo não obedece a `ArrowDown` com foco dado por JS; `value` + `dispatchEvent(new
  Event('change', {bubbles: true}))` do mundo isolado chegou ao React. Cliques, digitação e checkbox foram reais.

## Publicado — PR #5 mergeado pelo Gustavo, produção medida (22:05 UTC)

- **PR #5** (`bts-estacionamento-rateio-igual` → `main`), 2 checks, merge commit **`14e738d6`** em `origin/main`
  (`643497ab` é ancestral). Vercel publicou sozinha.
- Produção `m4gestaofitness.com.br/ferramentas/bts`, logado, `x-vercel-id: gru1::gru1::6njdx-…`, lida duas vezes
  (lista de opções e depois a Opção D aberta): **Vila Prudente · Opção D = R$ 10.336.000 · R$ 109.504/mês · cap 13,5 % ·
  TK R$ 120.147**; placeholders «480» e dica nos dois campos; nota do rateio igual presente; «não está entrando na conta»
  ausente; Gaviões R$ 7.370.000 / Farmacia R$ 2.966.000; aluguéis R$ 58.684 / R$ 50.819. Nada digitado em produção.
- Depois: `main` local avançado por `git fetch origin main:main`; worktree `bts-estac` removido e ramo local apagado
  (o remoto fica para o botão «Delete branch» do GitHub).

## Pendências

- ✅ Push, PR #5 e merge feitos pelo Gustavo; `14e738d6` NO AR, medido em produção (acima).
- ⏳ Decidir se «igual» é a chave certa ou se o rateio assumido deve seguir o terreno/construção (uma linha).
- ⏳ A linha «Turn Key» no cartão de player que só faz Shell (mesmo valor do Shell) — deixar, rotular ou esconder.
