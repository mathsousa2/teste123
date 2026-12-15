---
data: 2026-09-02 19:50 UTC
titulo: QR → Reportar corrigido e conferido no preview (commit 84a5992f)
estado: corrigido, conferido na tela, não publicado
---

- **Commit `84a5992f` "Corrigiu seleção de unidade"**, 02/09 19:25 UTC. **2 arquivos**, exatamente os do escopo: `src/routes/care.equipamentos.tsx` e `src/components/care/CareUnitSelector.tsx`. `careUnitStore.ts`, `care.m.$code.tsx` e `package.json` ficaram de fora, como pedido.

- **A causa foi corrigida no lugar certo.** Linha 936: `setOccurrencesUnitId(unit.id)` → `globalUnit.pickUnit(unit.id)`. A definição de `setOccurrencesUnitId` (linha 897) ficou intacta, e restaram exatamente **4 ocorrências** do nome: a definição mais as chamadas em 1207 (`goOccurrences`), 1211 (`openMachineFicha`) e 1302 (trocador da aba Ocorrências). Era a armadilha principal do prompt — mexer na definição faria toda navegação para Ocorrências marcar a escolha do dia em silêncio. Não caiu nela.

- **Cinto de segurança aplicado.** Linha 1075: `{globalUnit.needsSelection && !searchParams?.mcode && !searchParams?.mid && (`.

- **`report` preservado no login** (linhas 430-441): entra no `qs` e no objeto de `search`, do mesmo jeito que `mid` e `mcode`.

- **Chave do `mcodeHandledRef` corrigida** e melhor do que eu havia pedido: `const key = \`${mid ?? mcode ?? ""}|${searchParams?.report ?? ""}\`` — e a guarda foi **partida em duas** (`if (!mid && !mcode) return;` e `if (mcodeHandledRef.current === key) return;`). Necessário, porque com template literal a chave nunca é falsy; a guarda antiga confundia "sem deep-link" com "já tratado".

- **Rede de segurança no seletor:** `pointer-events-auto` na div raiz do `CareUnitSelector`.

## Conferido na tela (preview, admin, `chosenAt` zerado a cada cenário)

- **QR + report** (`?mid=…&mcode=RDP002&report=1`): o formulário "Reportar problema · 002 Cadeira Extensora · RDP-MAQ-002 · Bateria" abre **direto**, **sem** seletor, com "Rio das Pedras" no cabeçalho e **nenhum sintoma pré-marcado**. `localStorage`: `unitId` = RDP e `chosenAt` = hoje — a escolha do dia passou a ser marcada, que era a causa raiz.
- **Caminho do WhatsApp** (`?mcode=RDP002`, sem report): ficha da máquina abre, sem seletor, `chosenAt` marcado.
- **Teste do contrário** (sem parâmetros, `chosenAt` zerado): o portão **aparece normalmente**, `pointer-events: auto` no seletor e na linha, `document.elementFromPoint` no centro da linha devolve o seletor, e **clicar fecha o portão** e entra na unidade. O portão do dia continua fazendo o trabalho dele.
- **Módulo que não era o assunto:** M4 Care carrega igual (8 abas, sem Processos, 180 máquinas) e o hub também (5 módulos, Set 2026, 3 de 3 fechamentos, as 2 ferramentas).

## Estado
- `localStorage` do navegador do Gustavo devolvido ao normal (`chosenAt` = hoje, unidade RDP).
- Nenhuma ocorrência criada.
- **Não publicado** — decisão do Gustavo.

## Fica de fora, para outra fatia
- Técnico que escaneia o QR de máquina de unidade que ele não tem: `pickUnit` recusa a unidade (valida contra `allowed`), o portão não aparece por causa do item 2, e o formulário abre para uma máquina fora do escopo dele. É pergunta de permissão, anterior a esta correção.
