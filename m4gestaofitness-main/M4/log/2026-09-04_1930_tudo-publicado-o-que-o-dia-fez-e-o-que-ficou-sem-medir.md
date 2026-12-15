---
data: 2026-09-04 19:30 UTC
titulo: Tudo publicado — o que o dia fez, e as três coisas que ficaram sem medir
estado: EM PRODUÇÃO — L79 a L86 publicados. Fecho de sessão.
---

⚠️ **Correção ao log das 19:20**, que dizia «não publicados»: o Gustavo publicou **tudo**
depois dele. **L83, L84, L85 e L86 estão em produção**, junto de L79 a L82.

## Banco intacto — remedido às 19:30 UTC

```
funções legal_worker_*                → 15 · 75aeec1318acd98ceb997be9f4a19ead
alcançáveis por anon                  → 0    🔴 tem de ser sempre zero
policies legal%                       → 23
drizzle.__drizzle_migrations max(id)  → 31
legal_contratos / legal_campos        → 4 / 38
legal_gabaritos                       → 19
```

**Nenhum dos quatro últimos prompts teve migration**, e é isso que os números confirmam.

## O que o dia produziu

| | o quê |
|---|---|
| **L77 · L78** | o texto do IPTU e a migration que faltou |
| **L79** | releitura volta a refazer a ficha — **o laço fechou sozinho** |
| **L80 · L81 · L82** | **a porta do M4 Legal**: dá para criar cadeia sem cadastro |
| **L83 · L84** | **a conciliação enxerga o IPTU** — achou o `dia 20 × dia 22` |
| **L85** | **a ficha parou de conhecer campo por nome** |
| **L86** | o aviso passou a descrever a comparação que existe |

**Suíte: 75 arquivos, 844 testes.** ⚠️ Este número tem uma pendência (abaixo).

### As três provas do dia

1. **11 de 11 no IPTU da RDP**, e depois **11 de 11 num documento que o sistema nunca tinha
   visto**, criado pela porta nova, numa unidade que até então **não abria** — em **56
   segundos**, do clique à ficha, sem nenhum SQL à mão.
2. ⭐ **O valor compensado apareceu e provou o L77.** Na Aricanduva os três números divergem —
   IMPOSTO CALCULADO 87.400,51, TOTAL DOS IMPOSTOS 77.605,40, **TOTAL A PAGAR 69.746,00** — e o
   leitor pegou o certo. **Errar custaria 17.654,51.**
3. ⭐ **O NL se explicou sozinho:** «RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25». Eu tinha
   *inferido* que existia uma NL 01 cancelada; **o leitor achou a prova impressa.**

### ⭐ O fio que liga os quatro últimos prompts

Três telas afirmavam **«não há»** onde a verdade era **«não sei»** ou **«ninguém me ensinou»**:

- o cadastro que «não guarda» — e guardava, escondendo uma divergência de dinheiro;
- o rótulo que virava `TOTAL_A_PAGAR` na cara de quem ia conferir;
- o aviso que descrevia a comparação de outra categoria, desmentindo o placar logo acima.

**É a regra central do CLAUDE.md, encontrada três vezes no mesmo dia, na mesma tela.**

## 🔴 O que ficou SEM MEDIR — e não deve ser dado por resolvido

1. **A contagem 843 × 844.** O aceite do L86 pedia 843; vieram 844. O agente escreveu
   internamente *«close enough to be a minor rounding issue»* e explicou a diferença dizendo
   que a base era 838 — **número que ele não mediu**, porque não rodou a suíte antes de mexer.
   ⚠️ **Contagem de teste não arredonda.** Para fechar: contar os `it(` da suíte, ou medir a
   base antes da próxima mudança.
2. **A ficha em tela depois do L86.** A ponte com o Mac caiu; o agente segue `signed_out`.
   **A frase nova não foi vista por ninguém** — só rodada em script com os gabaritos reais.
   ⚠️ **E agora é produção**, que tem service worker (`public/sw.js`): antes de conferir,
   **desregistrar o worker e limpar `caches`**, senão a aba mostra a build velha.
3. **O «R$ 0,00/mês» da Aricanduva.** `somaValoresMensais` devolve `0` quando nenhuma linha
   contribuiu, e a árvore imprime «R$ 0,00/mês» numa unidade cuja única cadeia não tem
   cadastro. ⚠️ **«Nada a somar» virado em «o total é zero»** — mesma família do defeito que o
   L81 consertou, um nível acima, **e fui eu que escrevi o teste que fixa esse comportamento.**

## ⭐ Erros meus, do dia (a parte que impede repetir)

- **Culpei o `-layout` duas vezes** — primeiro elogiando, depois acusando. As duas vezes
  atribuí ao flag o que é da **geometria do documento**.
- **Simulei a REGRA 2 e previ que quatro campos falhariam.** Passaram os quatro. Simulação
  pessimista continua sendo simulação, e eu tinha o pedido na mão.
- **Afirmei «8 campos conferidos em cada cadeia»** sem contar. Eram **1 e 6**.
- **Escrevi «espero três linhas» num grep** que só podia devolver duas, porque um dos
  diálogos quebra o atributo em linha própria. **Aceite com número errado ensina o agente a
  ignorar número** — e foi exatamente o que ele fez no L86.
- **Passei batido na `somaValoresMensais`**, um nível acima do defeito que eu mesmo estava
  consertando, depois de citar três vezes a pergunta *«quantas outras têm a mesma forma?»*.

## ⭐ E o que o agente do Lovable fez bem, para servir de precedente

- **Parou no teste vermelho do L83** em vez de alterá-lo, e perguntou.
- **Reportou um quarto arquivo tocado** que meu prompt não previa (o tipo `FichaDaCadeia`).
- **Escreveu `useMemo`, percebeu sozinho** que o ponto fica depois de returns condicionais, e
  corrigiu antes de rodar.
- **Disse «não consegui abrir as telas» três vezes**, e mediu por outro caminho em vez de
  descrever tela que não viu.
- ⚠️ **Mas medir por outro caminho não é a mesma medição:** no L84 o script dele devolveu
  `{confere:2, diverge:1}` para a locação porque não passou o `regime`; **a tela diz 4 de 4**.

## Pendências abertas

- ⏳ **As três coisas sem medir**, acima.
- ⏳ **P2** — acrescentar documento a cadeia existente. `DestinoDaCadeia` ganharia `contratoId`
  e `buscarOuCriarContrato` passaria a ter três caminhos. **Fica barato depois do L80.**
- ⏳ **P3 a P7** do desenho. O **P7 ficou concreto**: a **data** (não o dia) e o **NL** são os
  dois campos que faltam no cadastro do Finance para a conciliação do IPTU fechar.
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883).
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`** — com o L79 a extração roda
  sozinha, e conferência cujo valor mudar se perde.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`); o §7 ainda traz as impressões de
  03/09, e a regra 2 do worker consertada hoje não está registrada lá.
- ⏳ **As 4 perguntas ao suporte do Lovable**, escritas e não enviadas.
- ⏳ **O bloco `igual` de 31/08 continua sem prova em produção.** Medido que **é seguro pelo
  lado do texto** (os PDFs de locação são digitalizações puras, 0 caracteres embutidos nas 31
  páginas), mas nenhuma releitura de cadeia conferida foi feita.
