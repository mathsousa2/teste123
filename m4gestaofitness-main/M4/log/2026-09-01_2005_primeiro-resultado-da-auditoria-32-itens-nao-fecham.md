---
data: 2026-09-01T20:05:00Z
titulo: O primeiro resultado da auditoria — 1.816 itens cruzados, 32 não fecham, e a maioria das suspeitas morreu na medição
estado: MEDIÇÃO; 58 escrito, nada aplicado
---

Com julho/2026 da Rio das Pedras em casa (1.698 vendas, 1.816 itens), dá para cruzar item a item
pela primeira vez. **O caminho até o número é mais importante que o número**, porque quase todo ele
foi eu derrubando a minha própria suspeita.

#### A sequência das quatro medições

**1.** `sale_value = item_value − discount` fecha em **1.186 de 1.816**. Sobram **630**, todos com
`idMembership`, todos vendidos por MENOS que a tabela menos o desconto, somando **R$ 7.912**.

⚠️ **Foi aqui que eu quase escrevi "R$ 7.912 de desconto irregular".** Não escrevi porque os
exemplos das duas turmas eram diferentes: quem fechava era *"1 ACESSO AVULSO"*, quem não fechava
era *"PLUS RECORRENTE ANUAL"*. **Diferença estrutural, não comportamental.**

**2.** Testei `quantity`, `corporate_discount` e `tax`: **quantidade é sempre 1, os outros dois
sempre zero.** Não era isso.

**3.** Testei o `value_next_month`: dos 630, **todos os 629 recorrentes têm o campo preenchido**, e
**597 têm `sale_value` exatamente igual a ele**. ⭐ **Para plano recorrente, `item_value` é a
referência e `sale_value` é o que se cobra no mês.** Os R$ 7.912 caem para **R$ 1.102**.

**4.** Testei pró-rata nos 32 restantes: **só 9 se encaixam** numa fórmula grosseira de dias. Não
fecha, e a minha fórmula é ruim demais para concluir. **Fica em aberto.**

#### O resultado

| | itens |
|---|---|
| `sale_value = item_value − discount` | **1.186** |
| Recorrente com `sale_value = value_next_month` | **597** |
| **Não se explicam** | **32** — R$ 1.102 |
| Vendidos ACIMA da tabela | **1** |

Os 32 se dividem em **9 vendedores**, nenhum concentrando: 17 itens em `SUPORTEEVO` (~R$ 10 cada,
START RECORRENTE MENSAL) e 6 itens em PLUS RECORRENTE ANUAL com diferenças de R$ 129 a R$ 143.

⚠️ **`SUPORTEEVO` não é pessoa, é a conta de suporte da fornecedora.** 17 contratos registrados por
ela. **Pode ser migração ou rotina de sistema — é pergunta, não acusação.**

> ⭐ **A lição, e ela é sobre disciplina, não sobre SQL:** a primeira medição dizia R$ 7.912 e nove
> décimos disso era estrutura do produto, não comportamento de ninguém. **Cada teste que eu fiz
> derrubou a minha própria suspeita, e o que sobrou é pequeno o bastante para uma pessoa olhar
> linha a linha.** Auditoria que aponta 630 casos não é auditoria, é ruído; auditoria que aponta
> 32 é uma tarde de trabalho de alguém.

#### ⭐ E a próxima medição já tem hipótese, vinda da fonte

O `ContratosResumoApiViewModel` de `/api/v3/membership` tem
`typePromotionalPeriod`, `valuePromotionalPeriod`, `monthsPromotionalPeriod`,
`daysPromotionalPeriod` e `installmentsPromotionalPeriod`.

**Os planos têm preço promocional de entrada.** Se a primeira cobrança é a promocional, é isso que
explica boa parte dos 32 — e sem a tabela de planos não há como saber.

#### ⭐ E há um motivo mais forte ainda para essa tabela

**O `item_value` é o preço que está no contrato, não o preço que está na tabela.** Quem edita o
preço na hora da venda faz o `item_value` acompanhar, e a diferença some. **Só um cadastro
independente do vendedor serve de referência.**

#### O 58, e a decisão de desenho que ele carrega

Coletor de `/api/v3/membership`, **catálogo versionado, sem `delete`**: `hash_versao` sobre os
campos de preço, `primeiro_visto_em` que nunca é reescrito, `ultimo_visto_em` atualizado a cada
importação. Mudança de preço vira linha nova.

⚠️ **Dito sem enfeitar no próprio prompt: isto não recupera o preço de julho.** A história começa
hoje. Para julho, a comparação vale com a ressalva de que assume que não houve reajuste.

E um detalhe que quase virou defeito: **o prompt proíbe mandar `active`/`inactive` na consulta.**
Plano aposentado tem de vir — uma venda de julho pode apontar para um plano desativado em agosto, e
filtrar na entrada apagaria justamente o caso interessante.

#### Fica aberto

- ⏳ Rodar o 58 e ver se `valuePromotionalPeriod` explica os 32.
- ⏳ ⚠️ Os 32 itens, R$ 1.102, em 9 vendedores — **lista para uma pessoa olhar**, não conclusão.
- ⏳ A pergunta sobre `SUPORTEEVO`.
- ⏳ `removed` volta nulo da API: venda cancelada segue invisível, e nenhum número de venda pode ser
  chamado de líquido.
- ⏳ 38 vendas e 39 itens de lixo com `sale_date` de 01/09, da janela ignorada.
- ⏳ Os outros meses e as outras duas unidades; janela diária nos check-ins.
- ⏳ Apagar o `M4/Documento_Bruto_Cap5.md`.
