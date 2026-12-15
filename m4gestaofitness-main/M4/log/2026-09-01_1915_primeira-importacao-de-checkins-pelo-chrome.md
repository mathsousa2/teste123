---
data: 2026-09-01T19:15:00Z
titulo: A primeira importação de check-ins rodou pelo Chrome — respondeu quatro perguntas abertas e quebrou numa quinta
estado: MEDIÇÃO EM PRODUÇÃO; 56 escrito, nada aplicado
---

Gustavo: **"Você não consegue fazer isso pelo Chrome?"** — consigo, e era o certo a fazer: o
coletor estava publicado havia horas sem nunca ter movido uma linha.

Importação de **agosto/2026 da Rio das Pedras**, disparada pelo Chrome dele às 19h05, com o mês
trocado de setembro para agosto no seletor e o botão da RDP confirmado pelo `unit_id` antes de
clicar — para não acertar o botão da unidade errada nem o de recebíveis, que apaga dado de verdade.

#### ⭐⭐ A resposta que mais importava: a chave enxerga UMA filial

```
Filiais encontradas: 54 (11.200)
```

**54 é a Rio das Pedras.** A chave de uma unidade só enxerga os check-ins dela. ⭐ **A decisão de
desenho de não mandar filtro de filial e medir depois estava certa, e o custo dela foi zero** — não
precisamos filtrar, e agora sabemos em vez de supor. Era a pergunta que eu vinha carregando desde
o prompt 54.

#### ⭐⭐ Wellhub e TotalPass vêm no mesmo retorno

```
Agregadores: Wellhub (5.732) · Totalpass (5.468)
```

E, no que já entrou (16.700 linhas de 11/08 a 31/08): **Wellhub 8.526 · Totalpass 8.174**,
**4.797 alunos distintos**, uma filial só.

> ⭐ **O item 4 da lista dele — "TotalPass" — deixa de precisar de raspagem de portal para o
> volume.** O mesmo endpoint entrega os dois agregadores. O portal continua necessário só para o
> valor por check-in e o teto.

#### ⭐ Duas dúvidas menores, fechadas

- **`status` é texto, não objeto** — vem `"Validated"` em 100% das linhas. O risco que eu tinha
  registrado na conferência do 54 (*"se for objeto, o insert falha alto"*) **não se materializou**.
- **`id_member` e `product` nunca vêm nulos.**

#### ⭐ A prova de completude funcionou como desenhada

```
11.200 nesta chamada · 11.200 no mês · o EVO diz 25.811 · 56 páginas · 56 requisições · parcial
```

Os três números lado a lado, exatamente o que o 54b corrigiu. **Sem o 54b, esta tela teria
gritado "Faltou linha" no fim de uma importação correta.**

⚠️ **E a conta do prompt 54 estava certa:** eu tinha calculado ~127 requisições e duas ou três
continuações. Vieram **56 requisições por chamada**, com 25.811 no mês — dá as três chamadas
previstas. O `BUDGET_MS` de 100 s é o teto, como esperado.

#### 🔴 A quebra, na segunda chamada

```
insert: ON CONFLICT DO UPDATE command cannot affect row a second time
```

É o Postgres recusando um `INSERT ... ON CONFLICT` em que **a mesma chave aparece duas vezes
dentro do mesmo comando**. Parou em **16.700 de 25.811**.

**Medi antes de culpar a chave, e a chave está boa:**

| | |
|---|---|
| `count(*)` = `count(distinct hash_dedupe)` nas 16.700 | **sim** |
| `checkin_time` nulo | **zero** |
| Granularidade de `checkin_time` | **segundo** — 14.669 horários distintos em 16.700 linhas |
| Duplicatas por (aluno, dia, hora, agregador) no que entrou | **nenhuma** |

⭐ **Quem duplica é a origem.** O endpoint não aceita parâmetro de ordenação — os únicos são
`DtStart`, `DtEnd`, `IdBranch`, `IdBranchOrigin`, `CheckinBranchIds`, `Aggregators`, `Skip`,
`Take`. Paginar por `Skip` sobre uma ordem que o servidor não garante faz o mesmo registro cair em
duas páginas.

> ⭐ **A lição: a chave de deduplicação estava certa e mesmo assim quebrou.** Deduplicar no banco
> protege entre lotes; **não protege dentro de um lote**, porque o `ON CONFLICT` não sabe resolver
> a mesma chave duas vezes no mesmo comando. São duas defesas diferentes e eu só tinha desenhado
> uma. **Todo upsert em lote alimentado por API paginada precisa colapsar em memória antes.**

⚠️ **E deduplicar não é o fim:** paginação instável também **pula** registro. O conserto tira a
quebra; quem prova que veio tudo é o `totalNoBanco` × `totalApi` no fim. Se sobrar diferença, a
saída é trocar a janela de mês por janela de dia — 31 varreduras pequenas. **Está escrito no 56
para não ser feito agora.**

#### O 56

Colapsar `rows` por `hash_dedupe` em memória antes do upsert, devolver **`duplicatasNoLote`** e
**mostrar esse número na tela** — é a única medida de quanto a paginação repete. A chave, o índice
e o `onConflict` não mudam.

#### Fica aberto

- ⏳ Rodar o 56 e refazer agosto da RDP do começo.
- ⏳ ⚠️ **Se `totalNoBanco` não fechar com 25.811 depois disso**, a paginação está pulando registro
  e a janela vira diária.
- ⏳ As vendas ainda não foram importadas — `evo_venda_dump` e `evo_venda_item_dump` seguem vazias,
  e o aceite do 55b (importar julho da RDP duas vezes) continua por fazer. **O 55b também não foi
  publicado.**
- ⏳ `/api/v3/membership`, o denominador de preço praticado × tabela.
- ⏳ Apagar o `M4/Documento_Bruto_Cap5.md`.
