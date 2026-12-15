---
data: 2026-10-18 05:15 UTC
titulo: Mercês — mezanino em L (525 m²): braço de 5,00 sobre o dente com copa, escritório e DML; a borda recua 1,38 (Atual) / 2,70 (Ampliado)
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: mezanino 30 × 17,50 → L de 525 m² (30 × 16,12 + braço 5 × 8,28 no Atual; 30 × 14,80 + 5 × 16,20 no Ampliado); borda a 22,28 da fachada nas duas; copa/escritório/DML no braço com passagem de 2,00; cardio 158 m²; outorga igual (R$ 40.314); 2.015 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (18/10, com prints do 3D)** — «se usarmos essa parte e mantermos o mesmo tamanho de área do mezanino quanto recua em relação à fachada? … antes de fazer o 3d me mostre uma planta baixa». Li «essa parte» como a faixa de 5,00 m da rampa (x 25–30), entre o dente e o mezanino.
- **Planta mostrada antes** — artefato privado https://claude.ai/artifact/LhCyVFQBe2foQH4Z6xjW7C (v1 com copa, escritório e DML na frente; v2 com eles no braço). Ele pediu «a copa/dml/escritório nesse canto novo» e depois «pode aplicar».
- **Conta** — 30·(50 − yb) + 5·(yb − Y_DENTE) = 525 ⇒ yb = (975 − 5·Y_DENTE)/25:
  - Atual: borda em **y 33,88** (era 32,50, **recua 1,38**), braço 5,00 × 8,28;
  - Ampliado: borda em **y 35,20** (**recua 2,70**), braço 5,00 × 16,20.
  - Nos dois a borda fica a **22,28 m** da fachada.
- **Disposição** (`mercesSubsolo.ts`: `MEZANINO` com 6 vértices, `SALAS_MEZ` com `porta: "corredor" | "passagem"`, `PASSAGEM_MEZ`):
  - fundo: fitness, vestiário feminino e vestiário masculino, como antes;
  - corredor de 2,00;
  - recovery 7,50 × 4,00 no canto esquerdo da frente;
  - no braço, encostados na divisa (x 27–30) a partir do dente: DML 3 × 2, escritório 3 × 2 e copa 3,00 × 3,33 (os 4,00 × 2,50 dele não cabem com a passagem, avisado);
  - passagem de 2,00 junto do guarda-corpo (x 25–27), com as portas das três salas.
- **Cardio 158,33 m²** (2 m² abaixo dos 160 por causa da passagem; avisado antes de ele aprovar). Outorga igual (mesma área): R$ 40.314.
- **Pilares** — frente (x 6, 12, 18 e o canto do braço x 25,2), mais um na beira do braço se ele passar de 9 m (só no Ampliado, depois das salas), e a linha da parede corredor/salas do fundo. Teste: nenhum pilar cai em sala, corredor ou passagem.
- **3D** — laje em L; guarda-corpo na borda e na beira do braço (até 20 cm da parede do dente); paredes das salas do braço sem duplicar a parede preta do dente; porta delas no lado da passagem; piso da passagem; esteiras e bikes fora da passagem. **Croqui** — folha 4 com o L, a passagem, as cotas «braço» e «da fachada»; a tabela da folha 4 deixou de listar «Pilares» e «Guarda-corpo» para caber Escada e PNE.
- **Testes** — teste do L (525 nas duas versões, recuo 1,38/2,70, 22,28 da fachada), salas do braço encostadas na passagem, pilares fora de salas e circulação, cardio 158,33. Suíte: **133 arquivos, 2.015 testes**, todos passando.
- **Reversível** — o retângulo de 30 × 17,50 está em `2b214604`.
