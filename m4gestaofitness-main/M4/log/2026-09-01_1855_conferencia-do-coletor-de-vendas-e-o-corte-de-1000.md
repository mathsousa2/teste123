---
data: 2026-09-01T18:55:00Z
titulo: O coletor de vendas conferido — o melhor escopo até agora, e um defeito latente que é o mais antigo desta base
estado: APLICADO E CONFERIDO, falta publicar (408acf5b); 55b escrito
---

Gustavo: **"55 pronto"**. Conferência pelo `get_diff`, e depois no banco.

#### O escopo — 7 arquivos, todos declarados, e nenhuma surpresa

Commit **`408acf5b263eff814c1411b57004af47ba883e97`**, *"Adicionou coletor de vendas do EVO"*,
18:45:46Z.

| Arquivo | + | − |
|---|---|---|
| `drizzle/migrations/0012_evo_venda_dump.sql` | 63 | 0 |
| `drizzle/migrations/meta/0012_snapshot.json` | 18 | 0 |
| `drizzle/migrations/meta/_journal.json` | 7 | 0 |
| `src/lib/integrations/evoVendas.ts` | 141 | 0 |
| `src/lib/integrations/evo.functions.ts` | **241** | **0** |
| `src/routes/_authenticated/finance/integracao-evo.tsx` | 92 | 6 |
| `src/integrations/supabase/types.ts` | 126 | 0 | (declarado como não contando) |

⭐ **`evo.functions.ts` com zero remoções** — puro acréscimo no fim, nenhuma função existente
tocada. **`evoScan.ts` e `evoCheckins.ts` ausentes do diff**, como o escopo exigia.

⭐ **Desta vez o commit não carregou trabalho da outra conversa.** O último commit do Legal foi
18:30 e este é 18:45 — a árvore estava limpa. Reforça o diagnóstico do arquivo das 17:05: o que
mistura não é o agente, é a janela de tempo entre duas conversas ativas.

#### O que o prompt pediu explicitamente e foi entregue

- **RLS `to authenticated` nas duas tabelas** — a divergência do coletor de check-ins (que caiu
  em `public` por omissão) **não se repetiu**. Medido: 2 policies, ambas `{authenticated}`.
  Total no schema foi de 154 para **156** — nada mais mudou.
- **O envelope não conhecido tratado como não conhecido:** `lerListaVendas` aceita array cru,
  `list`, `data` e `items`, e devolve **`null`** quando nenhum casa, para o chamador reclamar com
  o corpo cru. **Zero silencioso fechado antes de existir.**
- **A limpeza da janela apaga os itens pelos `id_sale` da janela** (`.in("id_sale", ids)`), não a
  unidade inteira — e apaga item antes de venda, na ordem certa.
- **`semItens`** contado e devolvido: venda sem `saleItens` grava a venda e nenhum item, sem
  inventar linha.
- **`vendasNoBanco` e `itensNoBanco`** contados na tabela com `count: "exact", head: true`, e
  **`null` quando a contagem falha** — nunca zero.
- 🔴 **O ponto que eu tinha marcado como "quebra em silêncio" foi tratado:** o `confirmacao`
  ganhou o quarto caso (`"vendasv2"`) **e as quatro derivações do diálogo** — título, corpo do
  texto, despacho do `onClick` e rótulo do botão — todas viraram ternário de quatro pontas.
  Nenhuma caiu no `else`.

#### O banco, medido

`evo_venda_dump` com **15 colunas**, `evo_venda_item_dump` com **21**, as duas com RLS ligada,
os três índices de leitura, e **0 linhas** em ambas.

**Testes do contrário — os três passaram:** `evo_sales_dump` continua com **3.182**;
`evo_checkin_dump` continua com **0**; recebíveis de agosto/2026 da Rio das Pedras continuam em
**1.675**.

#### 🔴 O defeito: `select()` solto na limpeza da janela

```ts
const { data: antigas } = await context.supabase
  .from("evo_venda_dump").select("id_sale")
  .eq("unit_id", data.unitId).gte("sale_date", iniIso).lt("sale_date", fimIso);
```

**Sem paginação. O PostgREST corta em 1.000 linhas sem erro e sem aviso.**

⭐ **É o defeito mais antigo desta base, e o aviso está no mesmo arquivo.** O comentário do
`lerTudoEvo`, algumas centenas de linhas acima, descreve o caso exato e o preço: *"julho/2026 da
RDP: 1.732 linhas no dump, 1.000 lidas, R$ 96.795,86 a menos indo para o DRE"* — e termina com
*"não reintroduza `.select()` solto em consulta sem teto"*.

**A consequência:** num mês com mais de 1.000 vendas numa unidade, os itens das vendas além da
milésima **não são apagados** na reimportação. O upsert por `(unit_id, id_sale, seq)` sobrescreve
o que casar, mas um item cujo `seq` deixou de existir — venda que tinha 3 itens e passou a ter 2 —
**fica para sempre**, contando como item de uma venda que não o tem mais.

⚠️ **Ainda não aconteceu**: as duas tabelas estão vazias. É latente, e é para consertar **antes da
primeira carga grande**.

> ⭐ **A lição, e ela é minha:** o prompt 55 mandou copiar a forma do `evoCheckins.ts` e listou o
> que não podia mudar — **mas não disse "toda leitura de tabela passa pelo `lerTudoEvo`"**. O
> aviso existia no código, a três telas de distância, e não no prompt. **Regra de escopo que
> depende do agente ler um comentário distante não é regra de escopo.** Nos próximos prompts que
> leem tabela, isso entra escrito.

**O 55b já está escrito**, trocando a leitura pelo `lerTudoEvo` com ordenação estável, e o aceite
é reimportar o mesmo mês duas vezes e exigir os dois números idênticos, mais zero item órfão.

#### ⚠️ O que NÃO foi conferido

- **Nada foi importado** — as duas tabelas têm 0 linhas. Continuam abertas: se o envelope do
  `/api/v2/sales` é array cru ou objeto, se `saleItens` vem preenchido em volume (só uma amostra
  confirmou), se `nameEmployeeSale` vem sempre, e quantas filiais a chave enxerga.
- **Não abri a tela com sessão.** Não entro na conta de ninguém.
- O 55 **não foi publicado** — está em pré-visualização.
