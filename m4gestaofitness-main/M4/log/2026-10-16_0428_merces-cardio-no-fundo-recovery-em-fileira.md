---
data: 2026-10-16 04:28 UTC
titulo: Mercês — cardio no fundo do mezanino de divisa a divisa (165 m²), salas fechadas nas laterais; recovery com as 6 cadeiras lado a lado
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: PROF_CARDIO 5,50 × 30 = 165; laterais de 7,41 (atual) com galeria de 1,50 e salas de 5,91; esquerda escritório 12 + vestiários 50 + 50 + depósito 6; direita recovery 45 (7,60 × 5,91, corredor de 3,81) e sala fitness 73; escada chega no cardio; 132 / 2.009 testes
area: projetos
tipo: registro
---

- **Gustavo (16/10)**, com um print da vista de cima:
  - «tente deixar o cardio na frente (fundo da academia) e as áreas fechadas nas laterais, é possível?»;
  - «a sala de recovery não fica legal uma pessoa na frente da outra, seria interessante ser em formato retangular, apenas cadeiras ao lado umas das outras e não de frente».
- **Layout** (`montar()` em `mercesSubsolo.ts`):
  - cardio = fundo de divisa a divisa, `PROF_CARDIO = 5,50` → 30 × 5,50 = **165 m²** (circulação incluída, ~44 equipamentos de 0,90 × 2,00 em duas fileiras viradas para a fachada);
  - laterais: `W = (460 − 165) ÷ (2 × (L − 5,50))` = **7,41 m** (atual) ou 5,57 (ampliado), com galeria de 1,50 na borda de dentro e salas de W − 1,50.
- **Esquerda** (frente → fundo): escritório 12, vestiário masculino 50, feminino 50, depósito com a sobra (6 m² no atual).
- **Direita**: recovery e sala fitness junto do cardio. No ampliado o escritório não cabe à esquerda e vai para a frente da direita.
- **Recovery** — 6 cadeiras **numa fileira**, lado a lado, de costas para a divisa e viradas para o vão, cabines de 1,25 com divisória de marcenaria. Sala de 7,60 × 5,91 = **45 m²** no atual (corredor de 3,81 na frente) e 7,60 × 4,07 = 31 m² no ampliado (corredor de 1,97).
- **Sala fitness** — 73 m² (atual) / 65 m² (ampliado).
- **Escada** — igual (2,40 m, centrada), agora chegando no cardio (`Y_BORDA_FUNDO`).
- **Testes** — reescritos:
  - cardio de divisa a divisa com 165 m²;
  - salas fechadas só nas laterais, à frente do cardio;
  - salas + galeria = 460;
  - vestiários 100 e escritório 12;
  - recovery em fileira única com corredor ≥ 1,50;
  - escada encostada no cardio.
  - Total 132 / 2.009.
