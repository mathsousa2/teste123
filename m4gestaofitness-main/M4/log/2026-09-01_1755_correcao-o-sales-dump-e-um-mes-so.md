---
data: 2026-09-01T17:55:00Z
titulo: Correção — o evo_sales_dump não é uma carga que parou, é UM mês importado uma vez, e eu li a coluna errada
estado: MEDIÇÃO; corrige o arquivo 2026-09-01_1630
---

⚠️ **Este arquivo corrige o `2026-09-01_1630_gargalo-da-auditoria-e-o-coletor.md`.** Pela regra 1
da convenção, correção é arquivo novo, nunca edição — o texto errado fica lá, e é esta seção que
manda.

#### O que eu disse, e estava errado

Escrevi que o `evo_sales_dump` mostrava *"uma carga retroativa que subiu e parou"*, apoiado nesta
curva:

```
mes      rdp    ari    tai
2026-01     1      —      —
...
2026-07  1719   1142      —
```

**A curva existe e os números estão certos. A leitura estava errada.**

#### O que a medição diz de verdade

| | |
|---|---|
| `dumped_at` mínimo e máximo, nas duas unidades | **2026-08-11** — o mesmo dia |
| Meses presentes por `registration_date` | **um só: 2026-07** |
| Linhas | rdp **1.871** · ari **1.311** · tai **0** |
| `id_branch_member` nulo | **3.182 de 3.182** |

> ⭐ **O `evo_sales_dump` tem UM mês — julho de 2026 —, importado UMA vez, em 11/08, em duas
> unidades. Nunca mais foi tocado.** Não é worker que parou; pelo que a tabela mostra, **nunca
> houve carga além dessa.**

#### ⚠️ Erro meu: agrupei pela coluna errada

O dump é janelado por **`registration_date`** — é esse o campo que o `evoDumpSales` usa para
apagar e reinserir o mês. **Eu agrupei por `sale_date`.** A curva 1 · 3 · 3 · 2 · 12 · 124 · 1719
não é volume mensal de carga: são as **datas de venda** dos recebíveis registrados em julho — uma
venda de janeiro cujo recebível foi registrado em julho cai em "2026-01".

> ⭐ **A lição, e é a terceira vez com esta forma exata neste projeto:** *medição certa, leitura
> errada.* Antes foi o "Wellhub não tem repasse em ARI e TAI" e o "Wellhub é centralizado na Rio
> das Pedras". Agora foi agrupar por uma data que não é a que define a janela. **Antes de contar
> linhas por período, conferir qual coluna o código usa como janela** — está no `delete` da
> própria função de importação, a uma leitura de distância.

#### O que muda na prática

- A auditoria de **venda × recebível** e a de **desconto/vendedor** não têm "dado velho": têm
  **um mês só, de nove dias antes do mapeamento atual**. É partir do zero, não remendar.
- O `id_branch_member` nulo deixa de ser mistério: o campo entrou no mapeamento em **20/08**, e
  a única carga é de **11/08**.
- ⏳ A pendência muda de *"descobrir por que o worker parou"* para **"construir o coletor de
  vendas"** — que já era o item 2 da ordem.
