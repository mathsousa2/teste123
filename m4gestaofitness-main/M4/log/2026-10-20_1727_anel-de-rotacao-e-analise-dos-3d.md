---
data: 2026-10-20T17:27:00Z
titulo: Anel de rotação NO AR no editor de /projetos; análise dos 3D: a causa é a ordem dos vértices do ECDESIGN, não a compressão
estado: NO AR, b2d4f84e (anel) · GLBs corrigidos NÃO publicados
---

#### Anel de rotação
- **Pedido** — «implemente isso no editor de layout do /projetos … pode publicar isso no editor de /projetos oficial».
- **O que entrou** — `src/components/projetos/merces/subsolo/cena.ts`, bloco `ANEL`. Com UMA máquina selecionada aparece um mostrador no piso, com marcas de 5/15/90° e rótulos 0/90/180/270. Arrastar a alça ou o trilho gira a máquina de 15 em 15°; com Shift, de 1 em 1°. O giro entra no desfazer (`passado`) e respeita o «travar»: se o lugar ficar inválido, a máquina volta. Cores do /projetos: #1f8a4c, #4cc38a, #141b17 e off-white. A dica do painel foi atualizada em `EditorLayout.tsx`.
- **O arrasto para mover já existia** no editor, com grade, ímã, laço e troca de lugar; não foi mexido.
- **Conferência** — `tsc --noEmit` = 0 (depois de `bun install --frozen-lockfile` no worktree: o `node_modules` do clone principal estava sem `three` e sem `@anthropic-ai/sdk`). `vitest` em `src/lib/projetos` deu 12 arquivos e 137 testes passando. Em produção, o texto novo foi achado em `/assets/projetos.merces-DrSBVTyE.js`.
- ⚠️ **A interação NÃO foi exercitada no navegador.** O Chrome headless abriu `/projetos/merces` local sem erro de página, mas o botão «Editar layout» não apareceu em 20 s (login?), e a ferramenta não clica por coordenada no canvas.
- **Paleta** — ⚠️ **Erro meu registrado:** o mockup saiu primeiro com o âmbar do Care e depois com o vermelho do Finance. O Gustavo corrigiu: «a cor do m4/projetos/ é verde». O /projetos não está no `registry.ts`.

#### Análise dos 3D — causa e gargalo
- ⭐ **Causa principal: a ordem dos vértices.** O `.ecdv` usa a convenção do DirectX (horária); o glTF espera anti-horária. Medido nos `.ecdv`: de 55% a 100% dos triângulos vêm invertidos em relação às normais. No navegador, que só desenha a face da frente, as superfícies finas somem e aparece o que está atrás. Isso explica o estofado «brilhando» (era a estrutura clara de trás), a carenagem sumida, a logo apagada e as torres ocas.
- **Auditoria dos publicados** (Blender, faces cuja ordem contraria as normais; 374 de 446 lidos): Nautilus com mediana de 99,8% e 131 de 137 acima de 50%. Cybex 4/4 e Matrix 3/3 acima de 50%, e fw-db 99,7%. **Life Fitness/Hammer (FBX), 111 lidos: mediana 0,5%.** **Movement (SketchUp), 119: mediana 1,1%.** ⭐ O defeito é do MEU conversor `ecdv2glb.py`, não das fontes e não das outras conversões. fw-ac e mtsbc têm 9%, menor.
- **Causas secundárias** — o alfa da cor do `.ecdv` é lixo (corrigido mais cedo). Vidro 30% e vidro fosco 50% deixavam a carenagem invisível; passaram a 70% e 85%. A miniatura `_P.png` do próprio ECDESIGN mostra a carenagem do Prestige VRS opaca.
- **Não é a compressão** — o glTF-Transform tira mediana de 14% dos triângulos (pior caso 52%, `nt-instinct-dumbbell-rack…r8001`). Mesmo assim, o render cru e o comprimido saem visualmente iguais nos 8 da amostra, comparados com as miniaturas do ECDESIGN.
- **Gargalo do processo** — a compressão chama o `npx` arquivo por arquivo. A reconversão completa (~7.300 GLB) passou de 3h40 e ainda está em Technogym/Precor/Cybex. ⏳ Trocar por um script único com a API do glTF-Transform.
- **Correção no conversor** — triângulo desvirado pela normal + `doubleSided: true` + Glass 0,7 / FrostedGlass 0,85. Nautilus já reconvertida: 295/295, 83 MB.
- ⚠️ **Pendente com «pode publicar»** — trocar os 131 `nt-*`, os 4 `cx-*`, `fw-db`, `ss-hab` e os 3 `mx-*` publicados pelos reconvertidos. Os caminhos são os mesmos, então não há migration.
