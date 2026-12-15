---
tipo: referencia
area: finance
---

# Como uma linha do DRE é composta — medido, não suposto

**23/08/2026** · escrito depois de eu errar uma maquete por assumir que o valor da
linha era o lançamento manual

## A regra, nas quatro fontes

O valor de uma linha do DRE num mês é:

```
linha = lançamento manual  +  cadastros na linha  +  fixa (condicional)
grupo = soma das linhas    +  despesa/entrada extra do grupo
```

1. **Lançamento manual** — `monthly_entries.value` daquela unidade, ano, mês e `row_id`.
2. **Cadastros que somam na linha** — `extras` com `kind` em
   `locacao`, `iptu`, `financiamento`, `investimento`. O `row_id` é a linha.
   **Somam sempre**, quantos forem.
3. **Despesa fixa** — `extras` com `kind = 'fixa'`. **Só entra se o lançamento
   manual for zero ou não existir.** Se há manual, a fixa é suprimida. Duas
   vigências no mesmo mês não somam: vence a de início mais recente.
4. **Despesa e entrada extra** — `extras` com `kind` em `despesa`, `entrada`.
   **Não pertencem a nenhuma linha**: vivem no grupo, sob a chave sintética
   `` `__g_${group_id}` ``.

Tudo isso já está implementado em `src/lib/finance/combine.ts`
(`extrasByRowForMonth`, `extrasByGroupForMonth`, `combineEntries`) e
`schema.ts` (`sumGroup`). **Qualquer tela nova deve ler essas funções, nunca
recalcular** — recalcular é como duas telas passam a discordar sobre o mesmo mês.

## O erro que isto causou, para não repetir

Montei uma maquete lendo só `monthly_entries`. Resultado, junho/2026 RDP:

| Linha | O que mostrei | O correto | O que faltava |
|---|---|---|---|
| Aluguel | 0,00 | **45.000,00** | locação ACADEMIA 38.000 + ESTACIONAMENTO 7.000 |
| IPTU | 0,00 | **13.415,57** | dois IPTU parcelados |
| Financiamentos | 0,00 | **171.256,00** | nove contratos vigentes |
| Investimentos | 0,00 | **62.830,75** | três cadastros |
| Estrutura | 0,00 | **5.799,53** | seis investimentos parcelados |
| EVO | 0,00 | **880,00** | despesa fixa |
| Conciliação Bancária | 0,00 | **299,00** | despesa fixa |
| Gestor de Tráfego | 0,00 | **1.000,00** | despesa fixa |
| Contabilidade | 0,00 | **690,87** | despesa fixa |

Nove linhas erradas de 45. **`monthly_entries` sozinho não é o DRE.**

## Onde a fixa é suprimida em junho/2026 (RDP)

Linhas que têm fixa cadastrada **e** lançamento manual — a fixa não entra:

| Linha | Manual | Fixa | Vale |
|---|---|---|---|
| Jurídico | 1.000,00 | 1.000,00 | manual |
| Social Media | 1.500,00 | 1.500,00 | manual |
| Maquinário / Preventiva | 1.000,00 | 1.000,00 | manual |
| Ar-condicionado | 1.440,00 | 1.440,00 | manual |
| EVO Nota Fiscal | 75,00 | 75,00 | manual |
| Fundo de Propaganda (FPP) | 2.000,00 | 2.000,00 | manual |

Os valores coincidem, então a supressão não muda o total hoje — mas se alguém
lançar um valor diferente do da fixa, o total muda sem aviso. **Toda tela que
mostra a linha precisa mostrar isso**, com a fixa riscada e a razão escrita.

## Extras de grupo em junho/2026 (RDP)

| Grupo | Itens | Total |
|---|---|---|
| Manutenção | 13 | 7.065,25 |
| Ocupação & Estrutura | 2 | 3.414,90 |
| Folha & Pessoal | 2 | 3.460,39 |
| Encargos | 1 | 1.735,24 |
| Marketing | 2 | 641,93 |
| Operacional & Administrativo | 3 | 483,61 |
| Faturamento (entrada extra) | 1 | 11.000,00 |

**Consequência para a conciliação:** classificar como "Despesa extra" manda o
valor para o balde do **grupo**, não para uma linha. Por isso o destino `extra`
guarda em `row_id` o **id do grupo**, e a chave no mapa do DRE é `__g_<row_id>`.

## KPIs escondidos em `monthly_entries`

Além das linhas do DRE, a tabela guarda chaves que **não** são linha:
`kpi_ativos`, `kpi_inadimplentes`, `kpi_avulsos`, `kpi_personais`,
`kpi_checkins_gp`, `kpi_checkins_tp`. Junho/2026 RDP: 1.671 ativos, 110
inadimplentes, 11.698 check-ins GymPass, 10.982 TotalPass.

Qualquer tela que varra `monthly_entries` precisa filtrar essas chaves, senão
elas aparecem como se fossem linha do DRE.

