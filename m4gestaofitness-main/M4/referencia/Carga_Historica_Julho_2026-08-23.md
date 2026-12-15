---
tipo: referencia
area: evo
---

# Julho carregado — e o volume real, medido

**23/08/2026** · substitui as estimativas de volume de `Finance_Estado_2026-08-23.md`

## O que aconteceu

O mecanismo de pedido subiu, foi testado e usado. Três pedidos, pela tela ainda
não — direto no banco, com o worker atendendo:

| Janela | Resultado |
|---|---|
| 10–16/08 (1ª tentativa) | **erro** — bug meu, ver abaixo |
| 10–16/08 (após correção) | **62 linhas novas**, 0 repetidas |
| **01–31/07** | **414 linhas novas**, 0 repetidas, 1 página, 7 segundos |

**A API do Santander deixa voltar até 1º de julho sem reclamar**, e um mês inteiro
cabe numa única chamada. A pergunta "até onde dá para voltar" está respondida para
julho; junho e maio ainda não foram tentados.

## O bug, e por que meu teste não pegou

```
✗ invalid input syntax for type date: "Mon Aug 10"
```

O `node-postgres` devolve coluna `date` como **objeto Date do JavaScript**. Meu
`String(janela_de).slice(0,10)` dava `"Mon Aug 10"` em vez de `"2026-08-10"`.

O Postgres falso da minha suíte devolvia **texto**, então o teste passou. O dublê
estava errado exatamente no ponto que importava — o tipo de erro que só aparece
contra o banco de verdade.

**Correção:** as datas passam a ser formatadas pelo próprio banco
(`to_char(janela_de,'YYYY-MM-DD')` na consulta do agendador). Isso mata o bug e
elimina de brinde um risco de fuso que eu não tinha visto. Foi acrescentada uma
trava: janela em formato inesperado recusa o pedido **antes** de gastar chamada no
Santander. E o Postgres falso do teste agora devolve `Date`, como o de verdade.

## A conta de passagem, provada

| Período | Dias úteis | Dias que não fecham em zero |
|---|---|---|
| julho | 23 | **0** |
| 10–21/08 | 10 | **0** |

**Trinta e três dias úteis seguidos fechando em R$ 0,00 exato.** Não é leitura de
uma janela: é a conta sendo varrida todo dia pelo ContaMax. O único dia com
resíduo é 24/08 (+80,00), e é porque ainda não foi varrido.

## O volume real — meu número estava errado duas vezes

Eu disse "~50 lançamentos por mês". Depois corrigi para "~340". **Julho, medido:**

| Balde | Linhas | Valor |
|---|---|---|
| Liquidação de cartão (crédito) | 117 | 212.094,84 |
| ContaMax resgate (crédito) | 9 | 278.292,18 |
| ContaMax aplicação (débito) | 14 | 243.298,08 |
| **Operacional — entradas** | **68** | 243.552,04 |
| **Operacional — saídas** | **206** | 490.640,98 |
| **total** | **414** | |

Créditos e débitos batem em 733.939,06 dos dois lados — daí o zero.

**São 274 lançamentos operacionais por mês que precisam de decisão** — uns 12 por
dia útil. Os 117 de cartão se resolvem numa ação só, e os 23 do ContaMax são
"fora do DRE".

Isso muda o peso da tela mais uma vez: 274 decisões/mês não é caixa de entrada,
é rotina diária. Seleção em lote, memória e regras automáticas deixam de ser
conforto — sem elas ninguém sustenta isso todo mês.

## Data futura no extrato

Dois PIX de R$ 40 recebidos no **domingo 23/08** foram datados pelo banco como
**segunda 24/08**. O extrato traz data futura em relação a hoje.

Consequência para a conciliação: a fila pode conter lançamento com data à frente,
e um PIX recebido no domingo 31/08 cai no caixa de **setembro**. A validação de
`banco_pedido_criar` recusa pedir janela terminando no futuro — isso continua
certo, porque o que volta na janela de hoje já inclui essas linhas.

## Estado do banco agora

142 linhas em agosto (10 a 24/08) + 414 em julho = **556 lançamentos**, cobrindo
33 dias úteis.

## Próximo

- Junho e maio, quando quiser — o mecanismo aguenta e a API respondeu bem.
- A tela (passo 3, `prompt-lovable.md`), para ele puxar sem depender de mim.

