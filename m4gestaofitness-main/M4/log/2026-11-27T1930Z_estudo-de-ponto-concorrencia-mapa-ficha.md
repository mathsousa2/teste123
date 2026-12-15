---
data: 2026-11-27
titulo: Estudo de ponto · Concorrência em tela própria com mapa e ficha
estado: preview (não no main)
resumo: botão «Concorrência (interno)»; mapa OpenStreetMap + lista com filtros + ficha da academia; migration 0125 aplicada
area: estudo-de-ponto
tipo: build
---
- Mockup aprovado (artifact 1J8XH9Mx7NTsi1RygDTTMS) → `src/components/tools/estudo/ConcorrenciaTela.tsx`.
- A concorrência saiu de dentro do Termômetro (lá ficou uma linha «Ver concorrência ↓»).
- Mapa: MapLibre + OpenFreeMap como o MapaEstudo — NÃO o Google (termos do Google; o mockup dizia «mapa do Google»). Google Maps só como link na ficha.
- Ficha: endereço, links (Google Maps, site da unidade, TotalPass, Wellhub), «Planos da academia» com centavos, «Agregadores · plano mínimo», modalidades, fonte e data.
- «Buscar preço no site da academia»: botão DESLIGADO, marcado «em desenvolvimento» (não implementado).
- Migration **0125_regiao_concorrencia_pontos APLICADA** na produção 27/11 ~16h10: `pontos` (até 400, com lat/lon) em regiao_concorrencia. Reversível: reaplicar a função da 0124.
- Conferido numa rota tela-teste na cópia limpa (não commitada) com dados reais da Ibitirama: mapa, lista, ficha de rede e de academia de bairro.
- Preview 9cb1090a = estudo-de-ponto f3ee64b7 + captacao-terrenos ec411e6c. Cópia limpa: 152 arquivos / 2.155 testes, build ok, tela-teste 0.
- Main: só com novo «pode publicar».
