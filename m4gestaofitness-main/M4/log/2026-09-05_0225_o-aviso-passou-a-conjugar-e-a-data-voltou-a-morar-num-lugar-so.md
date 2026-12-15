---
data: 2026-09-05 02:25 UTC
titulo: O aviso passou a conjugar, e a data voltou a morar num lugar só
estado: EM PREVIEW, falta publicar
---

- **L93 aplicado** (commit `70b10bc1`). Diff lido inteiro pelo MCP: **quatro arquivos, exatamente
  os do escopo.** 🔴 **Nada de banco** — nenhuma migration, função, policy ou consulta. A migração
  para o Supabase de São Paulo, que corre em outra conversa, não foi tocada.

## O que mudou

**(a) O aviso de limites conjuga o verbo.** O defeito estava medido na tela da Aricanduva: cadeia
sem cadastro ligado, nenhum campo com linha «no cadastro:», e o texto dizendo no presente
**«Esta comparação olha…»** — afirmando uma atividade que não estava acontecendo.

- ⭐ **A informação era boa; o tempo verbal é que estava errado.** Saber que a categoria seria
  conferida em quatro campos é o que diz para que serve ligar um cadastro. **Conjugar, não apagar.**
- **Medido, rodando a função:**
  > «Esta cadeia não tem cadastro do M4 Finance ligado, então nada está sendo comparado. **Quando
  > tiver**, a comparação **vai olhar** Exercício, Total a pagar, Vencimento da 1ª e Número da
  > notificação. **Não vai olhar** os outros 7 campos lidos…»
- 🔴 **E com cadastro o texto saiu palavra por palavra o de hoje** — conferido pela expressão 1 do
  aceite e por um teste novo que compara a frase inteira com `toBe`. **Só o verbo muda; a lista e a
  contagem são as mesmas.**
- ⚠️ **O ramo «não consegui ler o gabarito» não ganhou a frase do cadastro** — «não sei» manda
  sobre tudo, inclusive sobre a explicação de por que não há comparação.

**(b) `dataDoPapel` sumiu.** Era `dataPT` linha por linha — dívida que eu mesmo declarei no L91.
**`grep -rn "dataDoPapel" src` → vazio**, medido.
⭐ **E a regra que morava no comentário dela não sumiu com a função:** «sem data, o papel vai
sozinho — NUNCA `created_at` no lugar» virou comentário no ponto onde é obedecida. **Comentário que
guarda regra tem de migrar com a regra, não com o código.**

## O número do aceite, pela segunda vez seguida

- **Base 873 → acrescenta 3 `it(` → esperado 876. Medido: 75 arquivos, 876 testes, todos passando.**
  `tsc --noEmit` 0 · `bun run build` 0.
- ⭐ **Segundo acerto seguido**, e pela mesma razão dos dois: **contei os `it(` um a um no corpo do
  prompt em vez de somar de cabeça.** O erro do L91 (escrevi 9, eram 10) foi exatamente não fazer
  isso.
- **As seis chamadas de `avisoDeLimites` no arquivo de teste** — o aceite pedia o número, e o agente
  devolveu **seis**, com as linhas. Bate com o que eu tinha contado lendo o arquivo.

## Pendências

- ⏳ **Publicar o L93** e conferir a ficha da Aricanduva — o agente **disse que não conseguiu ver a
  tela** (`signed_out` sob `/legal`), então a frase nova só foi medida em código.
- ⏳ **Push do `434e6b1b` e do `5a1426a2`** — os dois só no Mac. ⚠️ Enquanto não subirem, um
  `git reset --hard` durante a migração leva os dois.
- ⏳ **O corte para São Paulo** — e os nove números do §7 medidos hoje servem de gabarito do outro
  lado.
- ⏳ **P3–P6** (⚠️ `app_role` sem `diretor`, 55 policies testam `has_role`) — depois do corte.
- ⏳ **Decisões abertas do §8 do desenho**; o seletor de papel do painel de continuação; preencher
  data e NL no cadastro do ACADEMIA.

