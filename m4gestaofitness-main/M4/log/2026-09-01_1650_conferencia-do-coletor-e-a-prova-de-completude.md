---
data: 2026-09-01T16:50:00Z
titulo: O coletor de check-ins conferido — escopo limpo, banco certo, e um defeito na melhor ideia do prompt, que era erro meu
estado: NO AR, 8aa65b67 (publicado depois)
---

Gustavo: **"54 pronto"**. Conferência feita **de fora, pelo MCP** — nunca pelo relato do agente.

#### O escopo, arquivo por arquivo contra a tabela do prompt

`list_edits` → commit **`8aa65b6756d91adb676af070aa63a28afef97601`**, *"Adicionou coletor
check-ins EVO"*, 01/09 16:39:24Z. `get_diff` devolveu **7 arquivos**:

| Arquivo | Ação | Declarado? |
|---|---|---|
| `drizzle/migrations/0011_evo_checkin_dump.sql` | novo, 52 linhas | ✅ |
| `drizzle/migrations/meta/0011_snapshot.json` | novo | ✅ |
| `drizzle/migrations/meta/_journal.json` | +1 entrada (`idx: 11`) | ✅ |
| `src/lib/integrations/evoCheckins.ts` | novo, 156 linhas | ✅ |
| `src/lib/integrations/evo.functions.ts` | **só acréscimo no fim** (linha 1273, +164) | ✅ |
| `src/routes/_authenticated/finance/integracao-evo.tsx` | 8 blocos, nos pontos declarados | ✅ |
| `src/integrations/supabase/types.ts` | regenerado | ✅ (declarado como não contando) |

⭐ **`evoScan.ts` não aparece no diff.** O arquivo declarado intocável — o que alimenta a
importação que abastece o DRE — não foi aberto. Nenhum arquivo fora da tabela; nenhum teste criado.

⭐ **A corrida de migration aconteceu e foi tratada.** O Legal levou a `0010_legal_perfil_e_limpeza`
entre o prompt e a build; o agente usou a **0011** e disse qual usou, como o prompt mandava.

#### O banco, medido — não lido no relatório

`evo_checkin_dump` existe com **17 colunas**; RLS **ligada**; **1** policy; índice único
`(unit_id, hash_dedupe)`; índices de leitura `(unit_id, checkin_date)` e `(aggregator, checkin_date)`;
**0 linhas**. Policies no schema: **154**, hash `710cf00bcb5be438a48fca8b5fd52254`.

**Teste do contrário: passou.** Recebíveis de agosto/2026 da Rio das Pedras continuam em **1.675**;
`evo_deposit_dump` (37.301) e `evo_sales_dump` (3.182) não se mexeram; as policies dos dois dumps
antigos estão idênticas.

#### 🔴 O defeito: a prova de completude compara o número errado

O servidor devolvia `count: rows.length` — **só o que veio nesta chamada**. A tela comparava esse
`count` com `totalApi`, o total **da janela inteira**. Como o mês vem em três chamadas:

| chamada | `partial` | `count` | `totalApi` | tela |
|---|---|---|---|---|
| 1 | true | ~11.600 | 25.340 | nada |
| 2 | true | ~11.600 | 25.340 | nada |
| 3 | **false** | **~2.140** | 25.340 | 🔴 *"Faltou linha: o EVO diz 25.340, gravamos 2.140"* |

> **O alarme dispara exatamente no caminho de sucesso.** A verificação só está certa quando a
> janela cabe numa chamada — o caso que o próprio prompt disse que nunca acontece para um mês.

#### ⚠️ E o erro é meu, não do agente

O aceite dizia *"o número de linhas gravadas na janela tem de ser igual ao `totalApi`"*.
**"Linhas gravadas" tem dois significados** — as desta chamada e as que existem na janela — e eu
não desambiguei. O agente implementou literalmente o que escrevi, e **o meu próprio teste de
aceite estava formulado em cima do defeito**: rodá-lo não pegaria nada.

> ⭐ **A lição: aceite escrito com substantivo ambíguo não é aceite, é sorteio.** Onde houver dois
> números com o mesmo nome — "gravadas", "salvas", "total" —, o aceite tem de dizer **de onde sai
> cada um**: da resposta da chamada, ou de um `count(*)` na tabela.

#### ⚠️ Três coisas menores, medidas antes de virarem acusação

1. **A policy nova é `to public`; as duas irmãs são `to authenticated`.** ⚠️ **Não é buraco, e
   conferi em vez de supor:** `is_approved(null)` devolve **false**, então `anon` não enxerga
   linha nenhuma; e o `grant` de `select` para `anon` **já existe igual** em `evo_deposit_dump`,
   `evo_sales_dump` e `banco_transacoes` (padrão do Supabase). Divergência de forma, não de efeito.
2. **`status: it?.status ?? null`.** Nos recebíveis o `status` é objeto (`status.name`). Se no
   check-in também for, o insert **falha alto** (coluna `text` recebendo objeto) — não é zero
   silencioso, mas é quebra possível na primeira importação. ⏳ Só a primeira importação diz.
3. **No diálogo, `salvas` é 0 fixo para check-in**, então ele sempre diz que o mês será apagado,
   mesmo na primeira vez. Cosmético; consertar exigiria mexer no `evoDumpStatus`, fora do escopo —
   **o agente fez a coisa certa dentro do escopo dado.**

#### ⚠️ O que NÃO foi conferido, e por quê

- **Nada foi importado** — a tabela tem 0 linhas. As cinco medições do aceite continuam abertas:
  filiais vistas pela chave, agregadores encontrados, valores de `status`, `total` × gravadas e
  colisão de hash.
- **Não abri o Care nem o hub com sessão.** Não entro na conta de ninguém. **Item em branco com a
  razão escrita, não ✅ de fé.**
