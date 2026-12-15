---
data: 2026-10-15 23:03 UTC
titulo: Mercês — declive lido no GeoSampa (cai ~5 m da rua para o fundo) e quanto de subsolo cabe (~1.243 m², até 80% do lote)
estado: pesquisa, nada implementado — falta decidir o uso do subsolo e pôr o relevo na cena
resumo: curvas 1:1.000 do GeoSampa nos lotes 049.115.0133 (839), 0134 (851) e 0028 (847): ~789 na testada (plana ao longo da rua), 788 em y≈9–13, 787 em y≈19–25, 786 em y≈25–36, 785 em y≈33–51, 784 no fundo; subsolo limitado pela permeabilidade de 20% (311 m²) → 1.243 m²; em ZM o estacionamento coberto é não computável (art. 62, III) e o subsolo de estacionamento fica fora da TO (art. 63)
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — print de /projetos/merces: «preciso alterar esse projeto porque também tem declive, faça o que fez hoje mais cedo para identificar. quantos m² posso fazer de subsolo nesse?», com a Consulta de Zoneamento (SQL 049.115.0133-2, 02/10/2026) e as matrículas 847 e 851.
- **Os lotes no GeoSampa** (`lote_cidadao`, setor 049, quadra 115): 0133 (nº 839, 527 m²) + 0134 (nº 851, 521 m²) = 1.048 m², igual à matrícula 141.610; 0028 (nº 847, 506 m²) = matrícula 25.016. Total de **1.554 m²**, que bate com o modelo. Testada medida de 29,79 m. O 839/851 fica à esquerda de quem olha da rua e o 847 à direita, como no modelo. A Rua dos Vilares cruza a ~30 m à esquerda.
- ⭐ **Relevo** (`curva_mestra` e `curva_intermediaria`, no sistema do lote: x ao longo da testada, y para o fundo):
  - 789 na testada, quase plana ao longo da rua (contorno de y −1 em x 3 a y +4 em x 37);
  - 788 em y 8–13; 787 em y 19–25; 786 em y 23–36; 785 em y 33–51; 784 em y 47–52 (o fundo).
  - O terreno **cai ~5 m da rua para o fundo**, uns 10%. Do outro lado da rua sobe (790–791). Os pontos cotados mais próximos (785,5) ficam na R. dos Vilares, fora do lote.
- **Leitura da Lei 16.402/2016** (texto da Câmara):
  - art. 61 §2º: com desnível de mais de 2 m na profundidade, o térreo pode ficar em qualquer cota entre a mais alta e a mais baixa;
  - Quadro 1: subsolo é todo pavimento abaixo do térreo;
  - art. 62, III: em ZM (fora das ZEU/ZEM do inciso I), a área coberta de circulação, manobra e estacionamento é **não computável sem limite de vagas**, mas, somada aos incisos I a VI, fica limitada a 59% da área construída total (§2º);
  - art. 63: a TO não vale para a parte do subsolo usada como estacionamento;
  - art. 68: só acima de 6 m de afloramento o subsolo precisa respeitar os recuos laterais e de fundo; aqui aflora no máximo ~5 m no fundo;
  - Quadro 1, definição de recuo: «ressalvados o aproveitamento do subsolo» (o subsolo pode ocupar os recuos).
- ⭐ **Quanto cabe** — o limite é a **permeabilidade de 20%**: 311 m² de solo natural sem edificação, nem em cima nem no subsolo. **Subsolo máximo: 1.554 − 311 = 1.243 m²**, fora do CA e da TO se for estacionamento. Se for academia, entra no CA (máx. 2 = 3.108 m²).
- **O que o declive faz** — com o térreo na rua (~789) e o piso do subsolo a ~785,8 (3,2 m abaixo): ~3 m de corte na frente, zero lá pelos y 32 e, no fundo, o piso fica ~1,8 m **acima** do chão natural. O subsolo sai ao nível do terreno no fundo e a escavação é pequena. A rampa de 3,2 m dá ~16–18 m a 20%.
- ⚠️ **Pendências** — o texto lido é o de 2016, e a 18.081/2024 e a 18.177/2024 alteraram partes da lei: conferir os arts. 62 e 63 na versão consolidada ou com a arquiteta. Desnível real: levantamento planialtimétrico (as curvas são de 1 em 1 m). Uso do subsolo (vagas ou academia) e se o relevo entra na cena 3D: a decidir com o Gustavo.
- **Reversibilidade** — total; nada mudou no código.
