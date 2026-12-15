---
data: 2026-10-18
titulo: Mercês — placa do portal só com «↑»; depois totem e portal desligados (pendentes)
estado: PREVIEW (ramo projetos-merces-frente) — NÃO no main
resumo: a «→» da placa do portal era herança da Vila Prudente (entrada ao lado) e estava errada aqui (portal em cima do acesso); em seguida o Gustavo pediu para tirar totem e portal por enquanto — desligados por COM_TOTEM_E_PORTAL = false, desenho guardado
area: projetos
tipo: registro
---

- Gustavo, 18/10 (print do 3D): «essa seta está errada né?» — sim: na Vila Prudente a entrada era lateral e a «→» mandava virar; na Mercês o portal fica em cima do acesso, então só «↑» (em frente). Corrigido na cena, no croqui e no quadro.
- Logo depois: «pode tirar o totem e o portal por enquanto, melhor». `COM_TOTEM_E_PORTAL = false` em `mercesSubsolo.ts`: TOTEM e PORTAL viram null nas simulações; a cena, o croqui (Folha 7: «totem e portal: pendentes») e os quadros escondem os dois. Ficam a placa do hall do subsolo e as setas no piso. Reversível: ligar a constante.
- Conferido: tsc limpo; suíte 133 / 2.018 (o teste da simulação agora exige TOTEM e PORTAL nulos); vite local + Chrome headless: 3D frontal sem totem/portal, 7 folhas sem quadro cortado.
- Pendência de 18/10 (totem/portal/sinalização) volta a ficar aberta para o totem e o portal.
