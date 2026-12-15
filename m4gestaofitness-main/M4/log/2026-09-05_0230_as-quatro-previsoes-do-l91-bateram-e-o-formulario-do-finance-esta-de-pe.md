---
data: 2026-09-05 02:30 UTC
titulo: As quatro previsões do L91 bateram — e o formulário do Finance está de pé
estado: NO AR, conferido em produção
---

- **L91 + L92 publicados e conferidos em `m4gestaofitness.com.br`**, com o `public/sw.js`
  desregistrado e os `caches` limpos antes, e lendo duas vezes.

## As quatro previsões do aceite, uma a uma

Ficha `/legal/contratos/9a64bd84-…`, **sem ninguém ter preenchido nada no Finance**:

| # | previsto | medido |
|---|---|---|
| 1 | aviso cita quatro campos e «os outros 7» | «Esta comparação olha **Exercício, Total a pagar, Vencimento da 1ª e Número da notificação**. Não olha os outros **7** campos lidos.» |
| 2 | placar continua «1 de 3 divergem» | **1 de 3 divergem** |
| 3 | vencimento continua dia 20 × dia 22 | «no cadastro: **dia 20** · diverge — o cadastro deveria marcar dia 22 · **este cadastro ainda** guarda só o dia…» |
| 4 | o NL para de dizer «o cadastro não guarda esse dado» | o bloco do NÚMERO DA NOTIFICAÇÃO **não traz mais a frase** |

- ⭐ **E um quinto número que fecha os outros:** a frase «não guarda esse dado» aparece **7 vezes**
  na tela — era 8. **Bate com o «os outros 7» do aviso.** Dois números independentes, na mesma
  tela, concordando.
- ⭐ **O «ainda» chegou à produção.** A confissão deixou de ser um limite do sistema e virou o
  estado deste cadastro.

## O formulário do Finance — a outra metade, que ninguém tinha visto

`/finance/cadastros?unit=rdp` → **IPTUs** → lápis do ACADEMIA. Medido nos próprios `input`:

```
text=«ACADEMIA» · text=«118.575,70» · date=«» · number=«20» · text=«»
```

- **Os três campos novos existem:** «Vencimento da 1ª parcela (data)», «Dia de vencimento» e
  «Nº da Notificação (NL)».
- ⭐ **`date` vazio e `number=20` LIGADO** — exatamente o desenho: sem data, o dia continua
  mandando. O campo do dia só desliga quando a data existir.
- **O rodapé está lá:** «Com a data preenchida, o dia sai dela. O NL é o número da Notificação: no
  mesmo exercício, a de número maior cancela e substitui a anterior.»
- 🔴 **Abri e cancelei. Medido no banco depois: as duas linhas de `extras` seguem com o `meta`
  original, sem `dueDate` e sem `nl`.** Nada foi gravado.

## Um brinde que eu não tinha conferido

- Ao clicar no cartão do IPTU, o balão do M4 Legal abriu dizendo **«1 documento · 1 página»** —
  é o L90 dentro do `LegalMarcaBotao.tsx`, que não tinha sido visto em tela nenhuma até agora.

## O que falta, e é ato de pessoa

- **A cadeia lê `vencimento_primeira = 2026-02-22` e `notificacao_numero = "01"`** (medido). Se
  alguém puser **22/02/2026** e **NL 01** no cadastro do ACADEMIA, os dois passam a conferir pela
  aritmética da comparação. ⚠️ **Não medi o placar resultante — só a aritmética dos dois campos.**
- ⭐ **Mas isso NÃO conciliaria a cadeia**, e é bom que não: o andamento é **0 de 11 conferidos**,
  e o §5 do desenho já dizia que *conferir é pré-requisito de conciliar, por construção*. Preencher
  o Finance fecha a comparação; **atestar continua sendo ato de pessoa.**

## Pendências

- ⏳ **`CLAUDE.md`** deve três: *greppe quem importa a constante — e serão testes* (medido: só
  `comparacao.test.ts` e `legalPuro.test.ts`); *congelamento de lista vale nos dois sentidos*; e o
  total **873**.
- ⏳ **Preencher data e NL no cadastro do ACADEMIA** — ato do Gustavo.
- ⏳ **P3–P6** (⚠️ `app_role` sem `diretor`, 55 policies testam `has_role`).
- ⏳ **Decisões abertas do §8 do desenho**; o aviso de limites em cadeia sem cadastro; o seletor de
  papel do painel de continuação; `dataPT` × `dataDoPapel`.

