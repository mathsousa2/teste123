---
data: 2026-11-27
titulo: Concorrência · como chegar (a pé e de carro) e ficha em seções
estado: preview (não no main)
resumo: regiao_concorrencia_rotas (0126 APLICADA); lista ordena pelo caminho real; ficha com seções que abrem e fecham
area: estudo-de-ponto
tipo: build
---
- Mockup v3 aprovado (artifact 1J8XH9Mx7NTsi1RygDTTMS). Pedido extra do Gustavo: ficha em cartões clicáveis.
- Migration **0126_regiao_concorrencia_rotas APLICADA** 27/11 ~17h: pgr_dijkstra um-para-muitos pela malha OSM (regiao_via), a pé e de carro (sem trânsito), segundos e metros; id nos «pontos». Reversível: reaplicar 0125 + drop da função.
- Desempenho: achar o NÓ mais próximo com filtro levava 12 s (Paulista, 2 km, 248 academias); trocado pelo início da VIA mais próxima (índice gist) → 0,27 s local; produção 2,6–3,3 s frio, 0,1–0,5 s quente.
- Tela: consulta separada, só com a Concorrência aberta («calculando os caminhos…»); ordenar a pé / de carro / linha reta; ficha: «Como chegar no Google» (rota com origem no endereço) + seções Como chegar / Planos / Agregadores / Modalidades com resumo na linha fechada; seções abertas valem para todas as fichas. Collapsible de ui/ estreado aqui.
- Conferido em rota tela-teste na cópia limpa (não commitada): linha «de carro» quebrava → corrigida.
- Preview 9bb12565 = estudo-de-ponto 6ad46892 + captacao-terrenos. Cópia limpa: 152 / 2.156 testes, build ok, tela-teste 0.
