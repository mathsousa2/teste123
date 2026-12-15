---
data: 2026-10-19 17:20 UTC
titulo: M4 Layout — 62 de 126 GLB flutuavam (caixa solta do three), máquina no ar fora da laje do mezanino, e «+ Adicionar» por pavimento
estado: PREVIEW (ramo projetos-layout-teste d57b3572) — aguarda «pode publicar»
resumo: Box3.setFromObject solto nos GLB comprimidos desce até 1,17 m abaixo dos pés: 62/126 modelos subiam (medido no navegador, caixa solta × precisa) e a pegada lida do arquivo inflava — caixa precisa na cena, miniaturas, visualizador do Care e IFC; encaixarNoPiso leva a máquina ao lugar válido mais perto da laje (mezanino); «+ Adicionar» em cada pavimento de «Neste layout»
area: projetos
tipo: registro
---

- **Pedido:** «não deveria dar pra adicionar em Neste layout/térreo/mezanino… e já adicionava no layout certo? corrija quando adicionamos uma máquina no mezanino ela aparece voando fora da área do mezanino, e também corrija alguns 3Ds que estão voando/flutuando».
- **3D flutuando — medido:** andaime `tela-teste-medir-glb` (apagado) carregou os 126 GLB (12 do teste + 114 do Care) e comparou `Box3.setFromObject(o)` × `setFromObject(o, true)`: **62** com diferença > 2 cm no min.y; piores HS-LLP 1,17 m, IL-SP 1,16, IL-PD 1,08, PL-FLY 1,04, PL-HSQ 1,02; do teste: bike 0,43, remada-tbar 0,26, supino-iso 0,24, pulldown 0,15. A caixa solta transforma a caixa de cada geometria (quantizada + nós girados) e sai maior que a malha. Corrigido em 4 lugares: cena.ts (carregar — também é dela que sai o `medirModelo`, a pegada do catálogo), miniatura3d.ts, **Modelo3DViewer do Care** (a medida «do arquivo» na ficha saía inflada) e exportarIfc (caixa das máquinas). Conferido de perto na cena: todas no chão.
- ⚠️ A medida 3D gravada no banco (`height_cm` da 0074) e os avisos de diferença de medida da ficha do Care podem ter vindo da caixa solta — NÃO conferido nesta sessão; vale remedir com a caixa precisa.
- **Mezanino no ar:** o clique é projetado num plano na altura da laje; fora da laje não há chão. `encaixarNoPiso(it, P, outros)` (layoutMaquinas): busca em anéis de 5 cm a posição mais perto com o contorno + 3 cm dentro do piso, fora dos obstáculos e das outras máquinas do pavimento. Usado no contorno que segue o cursor, no clique de colocar e em «Mover para o mezanino/térreo». Primeira versão encostava na borda e o arredondamento do clique (5 cm) jogava para fora («Fora do pavimento 1»); depois dois cliques fora caíam no mesmo canto — os dois corrigidos e cobertos por teste.
- **«+ Adicionar» por pavimento:** em «Neste layout», cada pavimento tem o botão; escolhe o pavimento e abre «Ver tudo»; a trilha mostra «Entra no mezanino». Pavimento vazio aparece com «Nenhuma máquina ainda».
- **Conferido:** suíte 136 / 2.048 (era 2.045, +3 de encaixarNoPiso); Mercês local (convidado): 3 colocadas no mezanino por «+ Adicionar», nenhuma fora da laje.
- **Reversível:** só código.
