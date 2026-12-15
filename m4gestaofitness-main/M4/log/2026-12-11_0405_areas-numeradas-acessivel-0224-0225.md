---
data: 2026-12-11 04:05 UTC
titulo: Áreas — padrão com copa para funcionários e só sugerido em academia de um andar, salas/depósitos numerados, busca, excluir com aviso e acessível/PNE (0224–0225)
estado: APLICADO no banco (0224, 0225) e no ramo configuracoes-nova 743adc7a, preview 5f5c23cc; NÃO no main
resumo: 19 tipos; Sala/Depósito = «Sala 2 · nome», número por unidade nunca reaproveitado; acessível/PNE = marca na área com rótulo do tipo; «Excluir» com AlertDialog (inativa)
area: care
tipo: registro
---

- **Gustavo, 11/12 (vendo a 0223)**: «o padrão é copa para funcionários e tire essa sugestão de padrão, não ficou boa porque nem toda academia é térrea, sugira quando for apenas»; tipos novos Copa / Copa para funcionários / Funcional / Alongamento / Avaliação física; «a partir do momento que você define uma sala e dá um nome essa é a sala 1 … outra sala … sala 2 o que acha dessa lógica para sala e depósito também com nome opcional»; «coloque um buscar aqui»; «faltou a opção de excluir área com aviso em pop up»; «opção de adicionar dentro do vestiário feminino/banheiro acessibilidade/PNE assim como nos banheiros únicos mistos ou banheiros acessíveis/PNE ao invés de banheiro PNE / vestiários acessíveis/PNE».
- **0224** (aplicada): copa sai do padrão, copa_funcionarios entra; + funcional, alongamento, avaliacao_fisica, deposito (repete); m4_area_tipos.prefixo_numero (Sala, Depósito); m4_unidade_areas.numero (único por unidade+tipo), número = maior já dado (ativo ou não) + 1 — nunca reaproveita, para a peça ligada à «Sala 2» não mudar de sala. Medido antes de aplicar: 1 sala_aulas já cadastrada por ele (Aricanduva, «Sala FITNESS») → migração passou a numerar o existente; conferido: sala_aulas#1.
- **0225** (aplicada): m4_unidade_areas.acessivel + m4_area_tipos.rotulo_acessivel (vestiários = «com banheiro acessível/PNE»; banheiros fem./masc./misto = «acessível/PNE»); banheiro_pne renomeado «Banheiro acessível/PNE»; + vestiario_pne «Vestiário acessível/PNE». Escolhi MARCA na área e não tipo duplicado (vestiário com PNE continua vestiário feminino na contagem/inventário). Conferido: 19 tipos, 5 aceitam a marca.
- **Tela**: sem andar → só «Acrescentar o térreo»; sugestão do padrão só com UM andar e vazio (sugereOPadrao) — sai «Começar pelo padrão»; «Acrescentar área» virou busca (sem acento, setas/Enter, «já neste andar» desabilitado, «numerada»); «Excluir» (área e andar vazio) com AlertDialog — conferido no preview: abre «Excluir «Cardio»?», cancelei; caixa Acessível/PNE na linha e ao acrescentar.
- **Medido**: tsc ok; vitest 2.565; build ok. Áreas de Aricanduva são dele (teste); não gravei nada nas unidades.
- **Reversível**: colunas/tipos novos; copa volta ao padrão se preciso; nome antigo «Banheiro PNE».
