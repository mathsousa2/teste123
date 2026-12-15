---
data: 2026-09-02 16:44 UTC
titulo: QR → Reportar cai na seleção de unidade, e a tela de unidade não responde ao toque
estado: diagnosticado, reproduzido em produção-preview, correção não aplicada
---

- **Sintoma relatado pelo Gustavo:** escanear o QR de uma máquina e tocar em "Reportar problema" leva para a seleção de unidade.

- **Reproduzido no preview**, logado como admin, com `localStorage["m4care.unidade.atual"].chosenAt = null` (que é o estado natural do primeiro acesso de cada dia). URL: `/care/equipamentos?mid=144dd03a…&mcode=RDP002&report=1`.

- **O deep-link NÃO é engolido — ele funciona por inteiro.** O `ReportProblemDialog` fica montado, preenchido e correto ("Reportar problema · 002 Cadeira Extensora · RDP-MAQ-002 · Bateria"), em `z-index: 50`. O `CareUnitSelector` é `fixed inset-0 z-[80]` com fundo opaco `#14120f` e simplesmente **pinta por cima**.

- **Causa raiz — o setter errado.** Em `src/routes/care.equipamentos.tsx` linha 933, o efeito de deep-link chama `setOccurrencesUnitId(unit.id)`, que é `globalUnit.setUnit` → `setCareUnit` em `careUnitStore.ts`. Esse é o setter *legado*: grava `unitId` e **deixa `chosenAt` intacto**. O portão depende só de `chosenAt`: para admin/GG, `needsSelection = !chosenToday`. Quem marca o dia é `pickCareUnit`, chamado só por `pickUnit` — e o deep-link nunca o chama.

- **Prova no `localStorage` depois do deep-link:** `unitId` já era a unidade da máquina (`374810a6…`, RDP) e `chosenAt` continuava `null`. A unidade foi trocada; a escolha do dia, não.

- **⚠️ O achado que muda a gravidade: não é só cosmético, é beco sem saída.** O `ReportProblemDialog` é um Radix modal, que põe `pointer-events: none` no `document.body`. O `CareUnitSelector` está fora do dialog, então **herda `pointer-events: none`**. Medido na tela: `body` → `none`; a linha "Rio das Pedras" do seletor → `none`; e `document.elementFromPoint` no centro dessa linha **não devolve o seletor**. Ou seja: o usuário vê "Escolha a unidade", toca numa unidade e **nada acontece**. Pior — o toque atravessa para o formulário invisível embaixo. Num teste, um clique meu marcou o sintoma "Peso travando" sem que nada disso estivesse visível. A única saída é recarregar a URL sem os parâmetros.

- **Atinge os dois deep-links, não só o QR.** Com `?mcode=RDP002` sem `report` (o caminho do "Ver ocorrência" do WhatsApp) acontece o mesmo: seletor presente, ficha da máquina montada em dialog, `body` com `pointer-events: none`, seletor não clicável.

- **Só acontece na primeira vez do dia.** Escaneando o QR uma segunda vez, com `chosenAt` já gravado por uma escolha manual, o formulário abre direto e o bug some. É por isso que passou despercebido.

- **Correção mínima proposta (não aplicada):** trocar, na linha 933, `setOccurrencesUnitId(unit.id)` por `globalUnit.pickUnit(unit.id)`. O QR é uma escolha de unidade explícita e inequívoca — deve satisfazer o portão do dia. Alternativa equivalente: suprimir o portão quando houver `searchParams.mcode || searchParams.mid`, na condição da linha 1072.

- **Dois achados secundários, do mesmo efeito:**
  - `beforeLoad` (linha 431) preserva `mid` e `mcode` no round-trip do login, mas **perde `report=1`** — quem escaneia deslogado volta na ficha, não no formulário.
  - `mcodeHandledRef` (linha 913) usa `key = mid ?? mcode` **sem incluir `report`**: uma segunda navegação para a mesma máquina com `report=1`, sem desmontar o componente, sai pela guarda da linha 914 e o formulário não abre.

- **Nada foi alterado no código nem no banco.** O `localStorage` do navegador do Gustavo foi devolvido ao estado normal (`chosenAt` = hoje) ao fim do teste. Nenhuma ocorrência foi criada.
