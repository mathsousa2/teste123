---
data: 2026-10-20
titulo: Mercês — rampa das «Padrão» a 4,00 m do alinhamento (COE Anexo I 8.3)
estado: preview
resumo: Nas duas «Padrão» a rampa passa a começar em y 4,00, com a entrada em nível antes dela. Dente da academia até y 16,50, fundos em 44,47; academia 1.082 e mezanino 525 iguais; vagas iguais. Ramo projetos-merces-recuo 5a057876, preview 452b7466.
area: projetos
tipo: decisão
---

- Pedido: «e os 4m da rampa de descida?», a partir de um print do preview, depois de eu ter dito que o 8.3 do COE é obrigatório.
- `INICIO_RAMPA_COE = 4` só nas D600. O `PATAMAR` das contas de área continua 0. A academia mantém a área porque os fundos andam 0,76 m (43,71 → 44,47).
- Mezanino retângulo: cardio 173 m², borda em y 26,97. Mezanino em L: cardio 158 m², borda em y 29,43. O pátio do fundo fica 0,76 m mais curto e as 13 travadas ainda cabem.
- O rótulo da contenção saiu da cena quando há recuo (ficava em cima dos rótulos da rampa e do corredor). A informação continua nas medidas.
- Teste novo: `RAMPA.y0 >= 4` nas duas «Padrão». Projetos 12 arquivos / 140 testes; `tsc` limpo. 3D conferido (três quartos da frente e planta).
- A conferir: acumulação de 3% (COE 8.F/8.G), cerca de 3 carros entre o alinhamento e o controle de acesso, se houver portão.
- Reversibilidade: total (constante em `montar()`; ramo fora do main).
