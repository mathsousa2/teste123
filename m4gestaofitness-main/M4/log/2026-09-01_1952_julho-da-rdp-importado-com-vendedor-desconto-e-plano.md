---
data: 2026-09-01T19:52:00Z
titulo: Julho da RDP importado — 1.698 vendas com vendedor, desconto e plano, e a auditoria de desconto tem dado pela primeira vez
estado: MEDIÇÃO EM PRODUÇÃO (57 aplicado, 656ab2d6, ainda não publicado)
---

#### O 57 conferido, e o escopo estava certo

Commit **`656ab2d6866ab1ba04071c98eb60c8cc970396e0`**, *"Corrigiu date filter na venda"*, 19:39:44Z.
Seis arquivos, todos declarados: migration **0013** (próximo índice livre, e disse qual usou),
snapshot, journal, `types.ts`, `evo.functions.ts`, `evoCatalogo.ts` e `evoVendas.ts`.
`evoScan.ts` e `evoCheckins.ts` **ausentes**. O commit `67e57e2f` do Legal (19:33) não entrou junto.

O comentário que ficou no código é o que interessa daqui a seis meses:
*"`dateSaleStart`/`dateSaleEnd` (as palavras invertidas em relação ao que parece natural) …
Nome que não existe é ignorado em silêncio e a API devolve o padrão dela — foi assim que julho
virou o dia de hoje."*

#### ⚠️ Erro meu de método: julguei o build antigo

Rodei a importação **2 minutos e 47 segundos depois do commit** e vi **exatamente o mesmo
resultado errado** — 38 vendas, todas de 01/09. Cheguei a achar que a correção não tinha pegado.

**Era o bundle antigo.** A skill de conferência diz isso com todas as letras — *"o preview serve o
bundle antigo por até ~10 minutos depois do build"* — e eu não esperei. Navegar de novo e repetir
cinco minutos depois deu o resultado certo.

> ⭐ **A lição: "rodei e deu igual" não é evidência de que a correção falhou se o relógio não foi
> conferido.** Antes de reabrir um defeito consertado, olhe quanto tempo passou desde a build.

#### ⭐ O resultado, na segunda tentativa

```
1.698 vendas · 1.816 itens nesta chamada · 1.698 vendas no mês · 1.816 itens no mês · 18 páginas
Vendas sem nenhum item: 0 · Filiais encontradas: 54 (1.698)
```

⭐ **"1.698 nesta chamada" e "1.698 no mês" iguais** — era exatamente essa contradição
("38 gravadas, 0 no mês") que tinha denunciado o filtro ignorado. Agora fecha.

**Conferido no banco, só julho/2026 da Rio das Pedras:**

| | |
|---|---|
| Vendas | **1.698**, todas dentro de 01/07–31/07 |
| Itens | **1.816** |
| Soma dos valores de venda | **R$ 221.814** |
| Vendedores distintos | **40** |
| `member_name` nulo | **0** |
| `receivable_ids` nulo | **9** (0,5%) — venda sem recebível existe |
| `total_value` nulo | **0** |
| Itens com `idMembership` | **1.681 de 1.816** (92,6%) |
| **Itens com desconto** | **87**, somando **R$ 3.906** |
| Itens com voucher | **3** |

> ⭐⭐ **É a primeira vez que este projeto tem, em casa, quem vendeu, quanto de desconto deu e em
> qual plano.** As três auditorias que dependiam disso — desconto irregular, vendedor, e preço
> praticado — deixam de estar bloqueadas por falta de dado.

#### ⚠️ `removed` volta nulo da API — a venda cancelada continua invisível

O mapeamento está certo e o campo existe: `raw ? 'removed'` é verdadeiro nas **1.698** linhas.
**Mas `raw->>'removed'` é nulo nas 1.698**, e `removal_date` também: zero preenchidos.

**A API devolve a chave com valor nulo.** Não é bug nosso e não é "não tem cancelada" — é
**"não sei"**, que é diferente.

⚠️ **Hipótese, não medição:** o endpoint tem `removalDateStart`/`removalDateEnd` como parâmetros
próprios, o que sugere que venda removida talvez só apareça quando pedida por essa janela. **Não
testei.** Enquanto não testar, **nenhum número de venda pode ser chamado de líquido de
cancelamento.**

#### ⏳ Fica aberto

- ⏳ **Testar `removalDateStart`/`removalDateEnd`** para descobrir se a venda cancelada é buscável.
- ⏳ ⚠️ **38 vendas e 39 itens de lixo** continuam na tabela, com `sale_date` de 01/09, da janela
  ignorada. Reimportar julho não as apaga. Apagar é destrutivo: **38 linhas de `evo_venda_dump` e
  39 de `evo_venda_item_dump`**, e é decisão do Gustavo.
- ⏳ Publicar 55b, 56 e 57 — a produção ainda está no 55.
- ⏳ Os outros meses e as outras duas unidades, em vendas e em check-ins.
- ⏳ Janela diária nos check-ins, se o ±2 de agosto incomodar.
- ⏳ `/api/v3/membership` — sem a tabela de planos, o `idMembership` dos 1.681 itens não tem contra
  o que ser comparado. **É o próximo gargalo real da auditoria de preço.**
- ⏳ Apagar o `M4/Documento_Bruto_Cap5.md`.
