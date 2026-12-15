---
tipo: referencia
area: finance
---

# Conciliação em lote — tudo ou nada

**24/08/2026** · achado pela revisão automática do agente do Lovable, durante o
build do seletor de dia. Não tem relação com aquele build.
**Estado: publicado em produção em 24/08/2026, testado.**

> **O aviso voltou em 25/08 — é reincidência do painel, não do defeito.**
> O agente do Lovable exibiu de novo *"Failed batch classification leaves half the
> work saved"* durante o build de desempenho. Reconferido na hora, nos dois lados:
> `banco_conciliar_lote(_itens jsonb, _lote_id uuid)` existe em produção, e o
> front chama **uma** RPC para o lote inteiro, sem laço por item, com leitura
> `Array.isArray(row) ? row[0] : row` e `supabase.rpc.bind(supabase)`. A string
> `banco_conciliar` no singular não aparece mais no caminho da tela.
> **Não apertar "Tentar corrigir".** Consertar o que já está consertado mexeria
> exatamente nos dois pontos que já quebraram uma vez (o `this` do `rpc` e o
> retorno tabular).

## O achado

*"Failed batch classification leaves half the work saved, with no way to undo."*

Ao classificar uma seleção de N lançamentos, a tela chamava `banco_conciliar`
**uma vez por lançamento**, em sequência, todas com o mesmo `_lote_id`. Cada
chamada é uma transação própria. Quando um item no meio falha — tipicamente na
trava de valor de `banco_conciliar`, *"este lançamento é de X e já tem Y
classificado; Z não cabe"* — os anteriores ficam gravados e a tela só mostra o
erro. Daí:

- os gravados não entram em "Feito nesta visita", então não há Desfazer;
- a fila de pendentes não recarrega, então eles continuam parecendo pendentes;
- o operador classifica de novo e **o valor entra duas vezes no DRE**.

Isso quebra a premissa do desenho do desfazer (`Conciliacao_Memoria_Lote_e_
Desfazer_2026-08-22.md` §2): *"uma entrada por ação, não por lançamento"*. E a
conciliação é a única tela que escreve no DRE.

Medido no dia do achado: `banco_conciliacoes` estava com **0 linhas** — o bug
existia mas ainda não tinha mordido ninguém.

## A decisão — tudo ou nada

**Falha em qualquer item aborta o lote inteiro. Nada é gravado.** O operador
corrige o item problemático e repete.

Descartado: gravar o que deu certo e relatar o que falhou. Num lote de 14, exigir
que a pessoa entenda o que sobrou salvo é pior do que refazer — ainda mais quando
o custo do engano é contagem dupla no DRE.

## Como fica atômico

Laço por item no cliente nunca é atômico. O laço foi para dentro do banco:

```
banco_conciliar_lote(_itens jsonb, _lote_id uuid default null)
  → TABLE(lote_id uuid, gravados integer)
```

Uma função plpgsql roda em uma transação só, então uma exceção desfaz tudo que já
foi inserido. A função espelha `banco_conciliar`: mesma guarda
(`service_role` ou `has_role(auth.uid(),'admin')`), `SECURITY DEFINER`,
`search_path = public`. Cada item é passado para `banco_conciliar`, que continua
sendo a única porta de entrada — as travas de valor, competência e unidade não
foram duplicadas.

A mensagem de erro diz posição, total, uuid do lançamento e a causa:

```
item 7 de 14 (lançamento 3f2a…) falhou: … — nada foi gravado
```

`banco_desfazer_lote(_lote_id)` continua servindo o Desfazer, sem mudança.

**Criada em produção em 24/08/2026.** É aditiva; reverter é
`DROP FUNCTION public.banco_conciliar_lote(jsonb, uuid)`.

## A armadilha do front — vale para o próximo build

O primeiro build do front passou em `bun run build`, no typecheck e em **513
testes**, e mesmo assim a classificação em lote **não funcionava em nenhum caso**:

```
Cannot read properties of undefined (reading 'rest') — nada foi gravado.
```

Duas causas, as duas invisíveis para o compilador:

1. **`rpc` chamado sem o `this` do cliente Supabase.** `SupabaseClient.rpc()`
   executa `this.rest.rpc(...)`; desestruturar (`const { rpc } = supabase`) ou
   passar a função como referência solta faz `this` chegar `undefined`.
2. **Retorno set-returning lido como objeto.** `banco_conciliar_lote` é
   `RETURNS TABLE`, então pelo supabase-js volta **array de linhas**:
   `data.lote_id` é `undefined`, o certo é `data?.[0]?.lote_id`. Sem isso o
   Desfazer nasceria sem `lote_id` mesmo com a chamada funcionando.

Lição de método: build verde e suíte verde não são prova de caminho feliz
funcionando. Exigir teste real do fluxo, e desconfiar quando o agente disser que
não conseguiu testar.

## Teste de aceitação executado (preview, 24/08)

Filtro "TARIFA", duas tarifas de 10/08 (R$ 1,70 e R$ 1,48), destino **Não é DRE**:

- classificou: contagem 146 → 144, aba 2843 → 2841, filtro 16 → 14;
- "Feito nesta visita" registrou **uma** entrada para o lote — `Não é DRE — 2
  lançamento(s)` —, confirmando que o `lote_id` chega e o retorno tabular está
  normalizado;
- **Desfazer** devolveu os dois à fila e tudo voltou a 2843 / 146 / 16. Sem
  resíduo.

Não testado na tela: o caminho de falha. Pela interface não dá para forçar um
valor parcial que estoure a trava. A atomicidade está garantida no banco e não
depende do front; o que fica sem prova prática é o texto do aviso.

