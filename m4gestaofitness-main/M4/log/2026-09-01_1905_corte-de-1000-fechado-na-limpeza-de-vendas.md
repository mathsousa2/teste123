---
data: 2026-09-01T19:05:00Z
titulo: O corte de 1.000 na limpeza da janela de vendas foi fechado — uma hunk, um arquivo
estado: APLICADO E CONFERIDO, falta publicar (89a2029c)
---

Gustavo: **"55b pronto"**. Fecha o defeito latente registrado no arquivo das 18:55.

#### O diff — o menor desta sessão

Commit **`89a2029cd9940a7e0ae90d8bfa6e8cd42c62d9b4`**, *"Corrigiu leitura de vendas no Evo"*,
18:59:08Z. **Um arquivo, uma hunk:** `src/lib/integrations/evo.functions.ts`.

A leitura solta virou:

```ts
antigas = await lerTudoEvo<{ id_sale: number }>(() =>
  context.supabase
    .from("evo_venda_dump").select("id_sale")
    .eq("unit_id", data.unitId)
    .gte("sale_date", iniIso).lt("sale_date", fimIso)
    .order("id", { ascending: true }),
);
```

- ⭐ **`.order("id")` está lá.** Sem ordenação estável o `.range()` do helper pode repetir e pular
  linha entre blocos — era o detalhe que eu tinha marcado como "não é enfeite".
- **`try/catch` devolvendo o mesmo formato de erro** (`select: <mensagem>`), porque o `lerTudoEvo`
  lança em vez de devolver `{ error }`. O comportamento da tela não muda.
- **`evoVendas.ts`, `evoCheckins.ts`, `evoScan.ts`, a migration `0012` e a rota: ausentes do diff.**
- **Sem regeneração de `types.ts`** — nada de schema mudou, e é o esperado.

⭐ **O commit também não carregou trabalho da outra conversa.** O `40de0951` do Legal
("Corrigiu onEnter do convite") é de 18:51, oito minutos antes; a árvore estava limpa em 18:59.

#### Banco: nada mudou, como tinha de ser

`evo_venda_dump` 0 · `evo_venda_item_dump` 0 · `evo_checkin_dump` 0 · `evo_sales_dump` **3.182** ·
recebíveis de agosto/2026 da RDP **1.675** · policies no schema **156**. Correção de código, não
de dado.

#### ⚠️ O aceite não pode ser dado por cumprido

O aceite do 55b é **importar julho/2026 da Rio das Pedras duas vezes** e exigir `vendasNoBanco` e
`itensNoBanco` idênticos nas duas, mais zero item órfão. **Nada disso foi feito** — as tabelas
continuam vazias.

> **Item em branco com a razão escrita, não ✅ de fé.** O que está conferido é que o código faz o
> que o prompt pediu; que ele funciona contra o EVO de verdade, ninguém sabe ainda.

#### Fica aberto

- ⏳ **Importar julho/2026 da RDP** — fecha o aceite do 55b **e** é a primeira carga de venda real
  deste projeto. Responde de uma vez: envelope do `/api/v2/sales`, se `saleItens` vem em volume,
  se `nameEmployeeSale` vem sempre, e quantas filiais a chave enxerga.
- ⏳ **Importar agosto/2026 dos check-ins** — `evo_checkin_dump` está em 0 desde que foi publicado.
- ⏳ Publicar o 55b (o 55 já está no ar).
- ⏳ `/api/v3/membership` — o denominador de "preço praticado × preço de tabela". Responde 200 nas
  três, é catálogo e não série temporal, então o coletor é pequeno. Seria o 56.
- ⏳ Apagar o `M4/Documento_Bruto_Cap5.md` (conteúdo já replicado no `log/`).
