---
tipo: referencia
area: legal
---

# Passo 4 — regime de pagamento (prompt_20), conferido

27/08/2026. Commit `79309225104b35145fd833b680d6e4b263d7b3af` — *"Corrigiu regime de pagamento"*.
Build e testes: **755 testes, 72 arquivos, passaram**. Nada publicado ainda quando este
documento foi escrito.

## O que a build resolve

`aplicarCorrecao` calculava a vigência do cadastro como `início do contrato + prazo` — meses de
**ocupação**. A regra do sistema (22/08, reafirmada em 26/08) é **caixa**: despesa entra no mês
em que o dinheiro sai. Logo **a vigência do cadastro marca os meses do pagamento**. O botão
propunha Nov/2024 para o ACADEMIA, que paga em atraso e portanto tem de marcar Dez/2024. Errado
por um mês, e errado para todo contrato que pague no mês subsequente.

Agora quem responde é uma pessoa, uma vez por contrato, ao lado da cláusula:

```
regime_pagamento   'mes_anterior' (−1) | 'mes_de_uso' (0) | 'mes_seguinte' (+1)
regime_definido_em / regime_definido_por   (os três andam juntos, por constraint)
```

## Aceite — os 8 itens, verificados na tela e no banco

| # | item | resultado |
|---|---|---|
| 1 | pergunta no bloco Dia de vencimento, com sugestão e motivo | ✅ com desvio, abaixo |
| 2 | regime nulo → sem botão de corrigir, com o pedido no lugar | ✅ |
| 3 | chamada direta ao servidor com regime nulo é recusada | ✅ testada de verdade |
| 4 | um clique grava os três campos juntos | ✅ `mes_seguinte`, 27/08 16:48, autor confere |
| 5 | comparação vira **confere** e o placar vira **3 de 3 conferem** | ✅ |
| 6 | trocar para `mes_de_uso` volta a divergir; trocar de volta restaura | ✅ |
| 7 | regime nulo → aviso âmbar *comparado sem deslocamento* | ✅ |
| 8 | `bun run build` e `bun run test` | ✅ 755 testes |

**Como o item 3 foi testado, e por que assim:** esconder o botão não é garantia. Interceptei o
`fetch` da tela, cliquei em *Corrigir o cadastro* com o regime respondido para capturar a URL e
o corpo do POST (`/_serverFn/6fc9bd98…`, alvo `vigencia`) sem deixar a requisição sair; pus
`regime_pagamento` de volta em nulo no banco; e reenviei a mesma chamada, direto. Resposta:

> responda quando este contrato paga, no campo Dia de vencimento — o cadastro marca os meses do
> pagamento, não os da ocupação

Cadastro intacto (`2024/11 → 2029/10`, R$ 38.000) e nenhuma linha nova em `legal_correcoes`.

**O desvio do item 1:** a sugestão aparece como sufixo *"· sugerido"* no botão, não pré-marcada.
Isso resolve uma contradição do próprio prompt, que pedia as duas coisas — *"aparece marcada
previamente"* e *"sugestão marcada não é resposta dada"*. Do jeito que ficou, nada parece
respondido até estar respondido. Aceito como está.

## Estado do ACADEMIA depois desta build

```
extras 71bb3c4d…    start 2024/11 → end 2029/10   (Dez/2024 → Nov/2029)   R$ 38.000   meta {}
legal_contratos     regime_pagamento = 'mes_seguinte', respondido em 27/08/2026
ficha               8 de 8 conferidos · 3 de 3 conferem
legal_correcoes     1 linha ativa (a correção de vigência aplicada em 26/08)
```

## Fila do prompt_21 — o que sobrou daqui

1. **O diálogo de confirmação não mostra as duas vigências.** Era o último parágrafo do item 3
   do prompt_20 e não entrou. Hoje ele diz só `de Dez/2024 → Nov/2029` / `para Nov/2024 →
   Out/2029`, sem a linha que explica *por que* os meses estão deslocados. É exatamente a tela
   em que se aperta o botão que mexe no DRE.
2. **Duas frases repetidas na mesma linha quando o regime é nulo** — *"responda quando este
   contrato paga"* aparece duas vezes, uma vinda de `COMPARADO_SEM_REGIME` e outra de
   `EXIGE_REGIME`. Culpa do prompt, que especificou as duas. Devem colapsar em uma.
3. **Responder a pergunta faz a tela inteira piscar "Carregando…".** `mutRegime` usa o mesmo
   `atualizar()` da correção, que invalida `extras`, `yearEntries` e `customRows` — as consultas
   do DRE. Mas responder não muda número nenhum, como o próprio toast diz. Deve invalidar só
   `["legalFicha", contratoId]`.
4. `regimeDefinidoPor` vem do servidor em `fichaDoContrato` e não é usado em lugar nenhum.
5. **Risco à frente:** a pergunta só existe dentro do bloco `dia_vencimento`. Um contrato sem
   esse campo lido não tem onde responder, e a correção da vigência fica travada para sempre.
   Hoje há um contrato só, e ele tem o campo — mas o passo 5 vai trazer os outros nove.

Somam-se às que já estavam na fila: as três miudezas do prompt_19 (o rótulo que nomeia só o
primeiro de dois cadastros; as contagens de Saídas/Entradas calculadas antes do filtro
"começados"; `basePrevia`/`diretoSelecao` provavelmente mortos) e a rede de segurança dos testes
do prompt_18 (o cliente falso descarta os argumentos de `.eq()`/`.in()`/`.is()`, então um UPDATE
sem WHERE passaria; o alvo `aluguel` não tem teste nenhum; `reverterCorrecao` não tem teste de
caminho feliz).

