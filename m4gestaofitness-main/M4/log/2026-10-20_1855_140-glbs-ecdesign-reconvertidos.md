---
data: 2026-10-20 18:55 UTC
titulo: 140 modelos 3D do ECDESIGN reconvertidos com as faces na ordem certa — no ar
estado: NO AR, commit 3c13465a
resumo: 140 GLB do ECDESIGN (131 Nautilus, 4 Cybex, FW-DB, SS-HAB, 3 Matrix) reconvertidos — faces invertidas mediana 99,8% → 0,1% (Blender); 140/140 conferidos em produção por SHA-1
area: care
tipo: registro
---

- ⭐ **O que foi** — os 140 GLB publicados que vieram do ECDESIGN5 (`public/care/modelos-3d/`) foram reconvertidos com o `ecdv2glb.py` corrigido: 131 Nautilus (`nt-*`), 4 Cybex (`cx-*`, inclusive `cx-prestige-total-access-lat-pull-21530`), `fw-db`, `ss-hab` e `mx-mg-a678/679/680`. Mesmos caminhos, **sem migration**.
- **A causa (achada na análise de 20/10, ver `2026-10-20_1727_anel-de-rotacao-e-analise-dos-3d.md`)** — o `.ecdv` grava os triângulos no sentido horário do DirectX; o conversor os escrevia como vinham, e 55–100% das faces ficavam do avesso em relação às normais. Correção: virar cada triângulo cujo normal geométrico se opõe à soma das normais dos vértices, mais `doubleSided: true`; alfa do `.ecdv` ignorado (é lixo); vidro com opacidade 0,7 (FrostedGlass 0,85).
- **Medição (auditoria Blender, `auditar.py`, 140 arquivos)** — faces invertidas: mediana **99,8% → 0,1%**; máximo 6,5% (`nt-benches-stretch-bench-9np-b7524`), único acima de 5%. ⚠️ `nt-instinct-dumbbell-rack-10pair-2tier-9nn-r8001` ficou com 4,0% e os halteres ainda parecem recortados no render — provável defeito do próprio 3D de origem, não investigado.
- **O que o Gustavo viu antes de autorizar** — 21 pares antes/depois renderizados no Blender (6 + 12 + 3 da linha Inspiration: Leg Press IPLP5, Pec Fly IPPF5, Rotary Torso IPRT5). Ele pediu os exemplos e depois disse «pode publicar».
- **Publicação** — push `4a4efa15..3c13465a` no main; conferido em produção (m4gestaofitness.com.br): **140/140 arquivos com o mesmo SHA-1 do commit**.
- ⚠️ **Erro meu registrado** — no primeiro aviso disse "imagem acima" mas o render só tinha aparecido para mim; o Gustavo perguntou "onde esta a imagem?". Lição: imagem para ele = abrir no Mac (`open`) e dar o caminho completo.
- ⚠️ **Pendências** — a reconversão da biblioteca inteira (7.320 GLB, fora do M4) segue em lote: Nautilus 295 e Cybex 310 prontos, demais marcas na fila. A compressão por `npx` arquivo a arquivo é o gargalo (horas); trocar por um script único com a API do glTF-Transform. Os GLB de LF/Hammer (FBX) e Movement (SketchUp) não precisam de correção (medianas 0,5% e 1,1%).
- **Reversibilidade** — porta, não alçapão: os GLB antigos estão em `4a4efa15`; voltar é `git checkout 4a4efa15 -- public/care/modelos-3d/<arquivo>` + push. Nenhum dado de banco mudou.
- ⚠️ **Erro meu registrado (2)** — empurrei este registro (`0e16a810`) sem rodar a porteira e sem `resumo`/`area`/`tipo` no frontmatter; corrigido no commit seguinte, porteira 0 bloqueio.
