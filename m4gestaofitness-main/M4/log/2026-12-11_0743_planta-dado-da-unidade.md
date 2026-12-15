---
data: 2026-12-11 07:43 UTC
titulo: A planta virou dado da unidade (0240, m4_unidade_plantas) — o Zelo lê e grava nela; cópia idêntica nos 4 andares
estado: NÃO no main — ramo configuracoes-nova (1254a6c1), preview 4fcf203e; 0240 APLICADA E CONFERIDA
resumo: planta por andar/mezanino de imóvel da unidade; 4 andares copiados de care_floorplans byte a byte (identico=true); Aricanduva ganhou Mezanino 1; care_floorplans intacta e sem leitura
area: banco
tipo: registro
---

- **Decisão dele (11/12):** «a planta tem que vir do banco da unidade, não do zelo, o banco da unidade que fornece informação». Antes (0235) a tela Plantas lia `care_floorplans` do Zelo.
- **Pergunta dele: «planta está conectada a um imóvel?»** — sim, pelo andar: `m4_unidade_plantas.andar_id → m4_unidade_andares.imovel_id`. Sem coluna de imóvel repetida na planta.
- **0240:** tabela `m4_unidade_plantas` (unidade, andar, mezanino, largura, altura, escala, paredes, escadas, desenho, zonas, rotacao_padrao, formato, origem), RLS com leitura `has_role admin`; escrita só por server fn.
- **Aricanduva:** o mapa tinha andar «mezanino» sem cadastro nas Áreas. Ele escolheu «Criar o Mezanino 1» → inserido `m4_unidade_mezaninos` (número 1, Térreo).
- **Medição:** 4 linhas copiadas — RDP Térreo (8 zonas, 440×235) e 1º subsolo (17 zonas, 416×237); Aricanduva Térreo (7) e Mezanino 1 (3), 147,3×360. Comparação JSON com o andar de `care_floorplans`: **identico = true nos 4**.
- **Código:** `lerPlantas` lê `m4_unidade_plantas` (chave por lugar `a:`/`m:`); a tela Plantas lista os andares de TODOS os imóveis (o Estacionamento de RDP aparece «sem planta ainda»). Zelo (`zelo.equipamentos.tsx`): `fetchFloorplans` → `plantasDoZelo` (formato antigo, id = unidade do M4); as duas gravações (rotação padrão e zonas) → `salvarPlantaDoZelo`, que confere `care_can_manage_unit`.
- **Conferências:** tsc limpo; vitest 185/2.599; build ok; porteira 0.
- **Reversibilidade:** `care_floorplans` não foi tocada (e há a guarda `backup_care_floorplans_20261211` da 0232); voltar = apontar `fetchFloorplans` e as duas gravações de volta. ⚠️ Mas, a partir de agora, o que o Zelo gravar só fica em `m4_unidade_plantas`.
- ⚠️ **Pendente:** enviar/desenhar planta nova para andar sem planta (Estacionamento de RDP, Taipas); `care_machines.map_floor` continua com a chave antiga (terreo/subsolo/mezanino) — é a posição da peça, convertida pelo nível do andar.
