---
data: 2026-11-30 15:05 UTC
titulo: IL-HBP «sumida» do catálogo Hammer — estava lá, mas em inglês; 140 nomes Hammer/Life Fitness para o português (0138, NÃO aplicada) e busca lendo o nome secundário sem acento
estado: NÃO no main — ramo catalogo-nomes-pt (487cda2f), no preview (e328089d); 0138 escrita e NÃO aplicada
resumo: busca do Pátio (matchBusca) só lia nome/marca/linha/código; lote de 05/08 da Hammer e da Life Fitness entrou com nomes do site em inglês → «supino» não achava IL-HBP; 0138 troca 140 nomes (conferido 140/140 casando 1 produto cada) e a busca passa a ler secondary_name e ignorar acento (+5 testes, 2.127 → 2.132)
area: care
tipo: registro
---

- **Pergunta** (Gustavo, 30/11): «por que essa maquina nao esta no catalogo da hammer do m4?» — link da Life Fitness para o Plate-Loaded Iso-Lateral Horizontal Bench Press (código IL-HBP no site).
- **Medição**: `care_products` tem IL-HBP («Iso-Lateral Horizontal Bench Press», Hammer Strength, Plate Loaded) aprovada desde 05/08/2026, com foto, 3D, 153 × 175 cm e o mesmo `manufacturer_url`. No Pátio em produção, a busca «IL-HBP» acha; «supino» mostra só 2 Hammer (IL-IP e HS-CP).
- **Causa**: `matchBusca` (`src/lib/tools/patioCatalog.ts`) olhava só nome, marca, linha e código, diferenciando acento. O lote de 05/08 entrou com os nomes do site em inglês; o de julho, em português.
- **Decisão** (Gustavo, «1» e depois «ok» na lista): nome principal em português, no padrão de julho; o inglês fica no nome secundário. Lista de 140 trocas revisada por ele na conversa. Inclui a correção «Remoada» → «Remada Cavalinho (sem apoio)» (PL-TBR) e «Smith» → «Smith Vertical» (HSSMV, eram dois «Smith» iguais).
- **0138** (`drizzle/migrations/0138_care_nomes_hammer_lifefitness_pt.sql` + snapshot + journal): cada troca presa a marca + código + nome atual; `secondary_name` recebe o nome antigo só onde estava vazio. Conferido em 30/11 por SELECT com os mesmos VALUES: **140 de 140** casam com exatamente um produto. **NÃO aplicada**: espera «pode publicar» (ordem: main, depois a 0138).
- **Código**: `CatalogEquip.nomeSecundario` (opcional), lido do `secondary_name`; busca sem acento (NFD). Vale para o Pátio e para o catálogo do M4 Layout (`CatalogoLayout.tsx` usa a mesma `matchBusca`). Teste novo `src/lib/tools/__tests__/patioBusca.test.ts` (5).
- **Medição do código**: `tsc --noEmit` limpo; `vitest` 2.132 passaram (era 2.127 no worktree do mesmo main; +5).
- ⚠️ **Erro meu**: na primeira ida ao preview, o merge com `origin/preview` deu conflito no `_journal.json` e eu mandei `HEAD^{tree}` mesmo assim — subiu um commit com a árvore igual à do preview (9d0a0bc6), sem efeito. Refeito com o conflito resolvido (o journal do preview era igual ao do main; ficou o do ramo) em e328089d. Lição: conferir `git status`/`diff --stat` depois do merge ANTES do commit-tree.
- **Reversibilidade**: código, por revert; 0138, trocando novo ↔ atual nos VALUES (o nome antigo está na própria migration).
