---
data: 2026-09-30T00:49:00Z
titulo: Vila Prudente 3 — pilares de 30 × 70 fora da boca das vagas, 31 → 27 pilares, 68 vagas mantidas
estado: APLICADO E CONFERIDO, falta publicar
---

- **O Gustavo aprovou** («ok») as duas melhorias de qualidade da avaliação do estacionamento.
- **Commit `6b9b217e`, ramo `vilaprudente3-grade`** (versão `grade-9m`):
  - Pilares de **30 × 70 cm** (`pilarR`), com o lado de 70 no sentido da vaga.
  - Linhas em y nos eixos 12,1 / 21,2 / 28,1: 5,05 · 12,45 · 20,05 · 24,15 · 31,05 · 36,95 · 44,65. No eixo 3,0: 5,05 · 12,45 · 14,85 · 24,15 · 31,05 · 36,15, porque ali o prédio acaba em 36,85.
  - A linha do meio das fileiras duplas (y 34,2) sai.
- **Medido por script**: 68 vagas (63 livres, 5 travadas), 23 motos e **27 pilares** (eram 31). **Zero** pilares fora do prédio, **zero** colisões com vaga, moto, pista ou corredor. Nas fileiras duplas, os pilares ficam a **1,20 m** da boca das vagas (2,00 m no eixo 3,0). tsc 0; vitest 105 / 1.580. A página local responde 200.
- ⚠️ **Erro meu, pego antes de subir**: na primeira versão, a linha 24,55 com 70 cm invadiria o corredor em 40 cm (24,55–25,25). Mudei para 24,15–24,85, rente ao corredor. **Lição**: a checagem de colisão agora testa pilar × corredor também.
- ⚠️ **Pendências**: nada foi enviado ao GitHub. O pré-dimensionamento (30 × 70, vigas ~90 cm) é de conversa, a validar com o calculista.
