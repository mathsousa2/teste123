---
data: 2026-09-30T00:30:00Z
titulo: Vila Prudente 3 — pilar do canto estava fora do prédio; pilares dos fundos vão para os eixos, 69 → 68 vagas
estado: APLICADO E CONFERIDO, falta publicar
---

- **Corrige o registro anterior da v3** (69 vagas).
- **O Gustavo viu no 3D e cortou**: «como que um pilar estrutural fica fora do prédio??? não tem sentido né».
- ⚠️ **Erro meu registrado**: pus o pilar do canto dos fundos em x 28,45 para cair na divisa entre duas vagas, e ele passou 25 cm da borda da academia (x 28,50). Eu mesmo tinha registrado esse detalhe como «passa 25 cm da face» e deixei como pendência, em vez de tratar como defeito. **Lição**: a checagem de colisão precisa testar também se o pilar está dentro da projeção do prédio, e não só se bate em vaga.
- **Correção (commit `b160335f`, ramo `vilaprudente3-grade`)**: os pilares dos fundos (y 45,05) caem nos eixos x 12,1 / 21,2 / 28,1, os mesmos das outras linhas. ⭐ Com isso também acaba a viga de transição que estava pendente desde 26/09. A fileira dos fundos (y 43,85) é refeita: 8,8 · 12,4–19,0 (4) · 21,5–25,9 (3) · 28,6 e 30,8. Sobra 1,10 m sem uso entre 11,0 e 12,1.
- **Medido**: 68 vagas (63 livres, 5 travadas), 23 motos, 31 pilares, eixos x 3 / 12,1 / 21,2 / 28,1. **Zero** pilares fora do prédio (x ≤ 28,50, y ≤ 45,35), **zero** colisões pilar × vaga/moto/acesso (antes eram 6, de 15 cm cada) e zero vaga × vaga. tsc 0; vitest 105 / 1.580. A página local responde 200.
- **Saldo contra a v2**: 67 → **68** vagas; vãos 11,3 → 9,1 m; sem balanço; sem pilar fora do eixo.
- ⚠️ Não foi enviado ao GitHub. Os pilares continuam com 30×30 no desenho.
