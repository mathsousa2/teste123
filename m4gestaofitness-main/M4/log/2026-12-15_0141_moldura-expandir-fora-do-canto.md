---
data: 2026-12-14
titulo: Moldura — botão de expandir saiu do canto (quebrava a regra dos cantos concêntricos)
estado: no preview, fora do main
resumo: botão estava a 14 px de um canto de raio 48 (32 px); foi para 40/48 do painel, 44 px, dentro do painel (rola junto); ainda não encaixa na linha dos botões de cada tela
area: tela
tipo: correcao
---
- ERRO MEU: a revisão da skill manda medir cantos antes de entregar; medi no Figma e não no código. Gustavo apontou no Equipe e no Acordo.
- Medido no preview (DOM): topo 40, direita 48, 44 px, pai = .mm-painel. Primeira linha de cada tela ganha 56 px de vaga à direita.
- Ainda diferente do Figma: na Locação o botão fica acima de «+ Adicionar contrato» (a 1ª linha é a trilha); no Equipe fica acima da linha dos botões. Encaixar de verdade = cada tela pôr o botão no grupo de ações dela.
- Junto: trabalho de outra sessão já no preview (5a6b506d, ec039ed0; 0304–0306) incorporado ao ramo antes do envio; diff contra o preview só na moldura e no log.
- Reversível: ramo/preview; main intocado.
