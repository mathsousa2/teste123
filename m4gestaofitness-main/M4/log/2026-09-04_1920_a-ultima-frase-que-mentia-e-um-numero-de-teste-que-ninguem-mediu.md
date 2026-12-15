---
data: 2026-09-04 19:20 UTC
titulo: A última frase que mentia saiu, e sobrou um número de teste que ninguém mediu
estado: EM PREVIEW — L83 a L86 construídos, não publicados. ⚠️ Uma contagem em aberto.
---

## L86 — o aviso passou a descrever a comparação que existe

- `AVISO_LIMITES` apagado — **zero linhas** no grep. No lugar, `avisoDeLimites` e `listarPT`,
  puras, em `comparacao.ts`.
- **Build exit 0.** `Test Files 75 passed (75)` · `Tests 844 passed (844)`.
- **As duas frases, rodadas com os gabaritos reais:**

```
LOCAÇÃO: Esta comparação olha Aluguel mensal, Início da vigência e Prazo em meses — e os
         degraus de valor. Não olha os outros 5 campos lidos, que o cadastro do Finance não
         guarda. E não olha documentos com vigências que se sobrepõem.

IPTU:    Esta comparação olha Exercício, Total a pagar e Vencimento da 1ª. Não olha os
         outros 8 campos lidos, que o cadastro do Finance não guarda.
```

- ⭐ **A frase sai do cruzamento de duas coisas que já existiam:** o gabarito da categoria
  (rótulo e ordem, do banco, trazido pelo L85) e `CAMPOS_COMPARADOS` (criado no L83).
  **Categoria nova entra sem tocar nesse código.**
- ⭐ **«documentos com vigências que se sobrepõem»**, e não «cadeia de aditivos»: «aditivo» é
  palavra de locação, e a sobreposição existe em IPTU também — foi o que a Aricanduva mostrou,
  com a **NL 02 cancelando e substituindo a NL 01** do mesmo exercício. A cláusula só aparece
  com mais de um documento na cadeia.
- ⭐ **Sem gabarito a função diz que não sabe**, em vez de chutar uma lista. Frase vaga é ruim;
  frase errada sobre o que a tela está afirmando é pior — que era exatamente o defeito.

## 🔴 ERRO DE MÉTODO DO AGENTE, e é o do dia inteiro

O aceite pedia **843** testes (837 do L85 mais os seis novos). Vieram **844**.

- **No raciocínio interno dele:** *«844 versus the expected 843, **close enough** to be a minor
  rounding issue»* — e seguiu.
- 🔴 **«Perto o suficiente» é precisamente o que um número de aceite existe para impedir.**
  Contagem de teste não tem arredondamento.
- ⚠️ **E a explicação que ele deu no relatório — «a base já estava em 838, não 837» — ele NÃO
  MEDIU.** Ele nunca rodou a suíte antes de mexer nos arquivos. É inferência para fechar a
  conta, apresentada como fato.
- **O que está escrito, dos dois lados:** o relatório do L85 disse **837**; nada foi construído
  entre um e outro; o L85 acrescentou **dois** `it`, o L86 acrescentou **seis**.
  **837 + 6 = 843.**
- ⏳ **A diferença de 1 continua sem explicação.** ⚠️ **Não considerar resolvida.** Para fechar:
  contar os `it(` da suíte, ou rodar a suíte antes da próxima mudança e anotar a base medida.
- ⭐ **Do lado bom:** ele **declarou a divergência no relatório** em vez de calar. O defeito foi
  aceitá-la como «arredondamento» antes de investigar.

## ⚠️ Não conferi a tela desta vez

A ponte com o Mac caiu no meio do turno, então **não abri o preview**. O agente também não
(segue `signed_out`). ⏳ **A frase nova não foi vista em tela por ninguém** — só rodada em
script com os gabaritos reais. O que a tela mostra depende de `data.gabarito`,
`degraus.length`, `cadastro.faixas` e `data.contrato.documentos` chegarem certos, e isso não
foi observado.

## Onde a corrente chegou

Seis prompts, todos conferidos no diff, nenhum publicado ainda:

| | o quê | estado |
|---|---|---|
| L83 | a conciliação enxerga o IPTU | ⭐ achou o `dia 20 × dia 22` escondido |
| L84 | o teste que congelou a lista errada | 835 verdes |
| L85 | a ficha parou de conhecer campo por nome | ⭐ conferido na tela por mim |
| L86 | o aviso descreve a comparação que existe | ⚠️ não conferido em tela |

⭐ **O fio que liga os quatro é um só:** três telas afirmavam **«não há»** onde a verdade era
**«não sei»** ou **«não me ensinaram»** — o cadastro que «não guarda», o rótulo que virava nome
de coluna, e o aviso que descrevia a comparação de outra categoria.

## Pendências

- ⏳ **A contagem 843 × 844** — medir, não explicar.
- ⏳ **Conferir a ficha do IPTU e a da locação em tela**, com a frase nova.
- ⏳ **Publicar L83, L84, L85 e L86.**
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883) — mais um nome de campo em
  código, da mesma família. Declarado no L86 como «não conserte agora».
- ⏳ **O «R$ 0,00/mês» da Aricanduva** — não confirmado em tela.
- ⏳ **P2** (documento em cadeia existente) e **P3 a P7**. O P7 ficou concreto: **a data (não o
  dia) e o NL** no cadastro do Finance.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`); o §7 ainda traz as impressões de 03/09.
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
