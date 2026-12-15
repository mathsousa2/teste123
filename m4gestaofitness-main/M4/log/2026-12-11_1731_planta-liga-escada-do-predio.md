---
data: 2026-12-11 17:31 UTC
titulo: Forma da planta liga à escada/elevador JÁ cadastrados no prédio (0242) — desfeito o tipo de área Escada (0241), que duplicava
estado: NO PREVIEW — ramo configuracoes-nova (2a408147), 0242 APLICADA, NÃO no main
resumo: escada é do prédio (m4_unidade_escadas, 0230) e aparece em Áreas; a Planta não oferecia; agora m4_unidade_area_formas tem escada_id/elevador_id (uma ligação só) e o seletor lista «Escadas e elevadores do prédio»
area: care
tipo: registro
---

- **Correção dele (11/12):** «não estou falando de cadastrar nova área dentro da planta… [Áreas] aqui eu tenho escada, [Plantas] aqui não».
- ⚠️ **Erro meu:** no 0241 criei um tipo de área «Escada» e o «Criar área nova neste andar» na Planta — segundo cadastro de escada, ao lado de `m4_unidade_escadas` (0230), que eu não procurei antes. Regra que fica: antes de criar tipo/tabela, `grep` pelo conceito nas migrations (0228 elevadores, 0230/0231 escadas).
- **0242:** `m4_area_tipos.escada` ativo=false (nenhuma área usava — medido 0); `m4_unidade_area_formas` + `escada_id` → m4_unidade_escadas, + `elevador_id` → m4_unidade_elevadores, CHECK `num_nonnulls(area_id, escada_id, elevador_id) <= 1`. Reverter: drop das colunas.
- **Tela:** seletor da forma = «Áreas» + «Escadas e elevadores do prédio» (escadas que chegam/passam no lugar por `escadaNoLugar`; elevadores do imóvel que param no nível, fora de mezanino). Contorno «ESCADA (CENTRAL)» → «Usar como «Escada 1 · Central»» (`sugerirCirculacao`). Removidos «Criar área nova» e «Criar «Escada» e usar».
- **Sobreposição:** `m2Liquido` desconta da Musculação a forma da escada dentro dela; `areaDoPonto`: a menor forma ligada vence, e se for escada/elevador o equipamento não ganha área.
- **Conferido no preview (DOM):** RDP Térreo — CENTRAL → «Escada 1 · Central», FUNDOS → «Escada 2 · Fundos»; o seletor da forma pequena (hoje ligada à Musculação por ele) lista Escada 1 · Central e Escada 2 · Fundos. ⏳ Não troquei a ligação — é dado dele.
- **Conferências:** tsc; vitest 185 / 2.601; build; porteira 0.
