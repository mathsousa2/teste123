---
tipo: referencia
area: finance
---

# Aba "Processos" voltou pro home do M4 Care — diagnóstico e correção (28/08/2026)

## O sintoma
Em `/care/equipamentos` a aba **Processos** aparece na barra principal (Início · Catálogo · Máquinas · Mapa · Preventiva · **Processos** · Histórico · Ocorrências · Compras) E também dentro do **Painel gerencial** (avatar → Painel gerencial → Agenda | Processos | Etiquetas). Duplicada. Por decisão de produto (S35, 24/07), Processos é **só do Painel gerencial**.

## A linha do tempo (rastreada commit a commit)
- **24/07 11:25 — `1e93d864` "Corrigiu aba Agenda e Processos"**: Processos existia como **sub-aba do Painel gerencial** (`gestaoSub === "processos"`).
- **24/07 11:35 — `958c2790` "Migrou Painel gerencial para dropdow"**: o painel foi pro menu do avatar e a aba saiu da barra. **Mas sobraram dois resíduos** em `src/routes/care.equipamentos.tsx`: o `import { ProcessosView }` e o `const canSeeProcessosSubtab`, ambos órfãos (importados/calculados e nunca usados).
- **24/08 21:37 — prompt do Gustavo** (bloco de 3 pontos independentes: fila offline, QR de qualquer domínio, e o ponto 3): *"A aba de Processos existe no código e nunca aparece. `ProcessosView` é importado (≈linha 55) e nunca renderizado; `canSeeProcessosSubtab` (≈838) é calculado e nunca usado. Ligue os dois."* — com a ressalva de conferir antes se o `ProcessosView` estava funcional.
- **24/08 21:44 — `404311ee` "Corrigiu bloqueio de fila e QR"**: o agente confirmou que o ProcessosView estava funcional (tabelas + 3 RPCs) e **ligou a aba na barra principal**, "entre Preventiva e Histórico".

## A causa raiz (o que aprender)
Não foi o Lovable inventando. Foi **código morto que não era morto — era resíduo de uma remoção deliberada**. Numa auditoria de import/const órfãos, o resíduo se parece exatamente com bug ("existe e nunca aparece"), e o pedido foi religar. Além disso a mudança entrou de carona num commit chamado "Corrigiu bloqueio de fila e QR", o que a deixou **invisível no histórico**.

**Regra que sai daqui:** toda vez que algo for removido da UI por decisão, ou se apaga o resto (import/const/tipo) junto, ou se deixa um comentário dizendo por que aquilo está ali e não deve ser religado. Senão a próxima auditoria "conserta" de novo.

## Onde o código está hoje (HEAD, `src/routes/care.equipamentos.tsx`, 12.359 linhas)
- ~57: `import { ProcessosView } from "@/components/care/ProcessosView";`
- ~852: `const canSeeProcessosSubtab = effectiveManage || careIdentity.isAdminOrGG;`
- ~854 / ~867 / ~871: literal `"processos"` nas três uniões de tipo (`visibleTabs` Record, `firstVisibleTab`, `useState` do `tab`)
- ~863: `processos: canSeeProcessosSubtab,` dentro de `visibleTabs`
- ~1170–1172: o `<TabBtn ...>Processos</TabBtn>` na barra
- ~1319–1323: o ramo `) : tab === "processos" && canSeeProcessosSubtab ? (<ProcessosView .../>`

O Painel gerencial é independente disso: `src/components/care/CareIdentityHeader.tsx` → `GestaoPanelDialog` (sub-abas Agenda | Processos | Etiquetas, com seu próprio `canSeeProcessosSubtab` na linha ~119). **Tirar a aba da barra não afeta o painel.**

Deep-link: `?tab=processos` passa pelo filtro `if (!visibleTabs[t]) return;` (~951), então depois da remoção ele simplesmente não faz nada — cai na aba padrão. Sem tela branca.

## A correção pedida ao Lovable (28/08)
Escopo de **1 arquivo só** (`src/routes/care.equipamentos.tsx`): remover o TabBtn, o ramo de render, a entrada em `visibleTabs`, o literal `"processos"` das 3 uniões, **e também o import e a const órfãos** — deixando no lugar do import um comentário-trava: *"Processos NÃO é aba do M4 Care — vive só no Painel gerencial. Não religar aqui."*

Blindagens explícitas no prompt: não tocar em `ProcessosView.tsx`, `CareIdentityHeader.tsx`, no teste `processosGrupos.test.tsx`, em nenhuma migration/RPC (`care_maintenance_rules`, `care_maintenance_rule_changes`, `care_maintenance_rule_proposals`, `care_update_maintenance_rule`, `care_submit_maintenance_rule_change`, `care_decide_maintenance_rule_proposal`), e **nada** de Finance/Legal/Orion/Tools.

