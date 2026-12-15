---
data: 2026-10-18 05:44 UTC
titulo: Mercês — escada do mezanino com 1,50 (em U, 16 m²) e uma segunda opção no 3D, reta na parede esquerda (13 m²), com seletor na tela e no croqui
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: escada do mezanino 2,40 → 1,50; montar(versao, escada) com "u" (3,10 × 5,14, no meio da fachada) e "reta" (1,50 × 8,48, na parede esquerda; o recovery anda 2 m); seletor «Escada do mezanino» e ?e=reta; largura mínima a confirmar na IT 11; 2.016 testes
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — «essa é a escada que mais me economiza espaço?». Respondi:
  - não; com 2,40 a reta ocupa 21 m², a em U 30 m², a em L ~23 m²;
  - o que mais pesa é a largura: com 1,50 a em U ocupa ~16 m² e a reta ~13 m²;
  - ⚠️ a largura mínima depende da lotação (estimei ~100 pessoas, ~1,20–1,65 m), a confirmar na IT 11 dos Bombeiros de SP.
  - Ele: «quero e também faça junto uma outra opção no 3d que ocupe menos espaço possível».
- **Aplicado** — `EscadaMezanino = "u" | "reta"`, `ESCADAS`, `montar(versao, escada = "u")`; `numeros`/`medidas` aceitam a escada. `ESCADA_MEZ` ganhou `tipo`, `w`, `h`.
  - **"u"**: 1,50 por lance, 10 cm entre eles, patamar de 1,50 (+2,50), 3,10 × 5,14 (16 m²), no meio da fachada (x 10,95–14,05).
  - **"reta"**: 1,50 × 8,48 (13 m²), um lance de frente para o fundo encostado na parede esquerda (x 0,25), patamar de 1,20 no meio, chega no canto da borda. Com ela o recovery anda 2 m (x 2,00–9,50), para a chegada ter passagem até o corredor — no Ampliado a faixa na frente dele tem só 0,80. Cardio e salas iguais.
  - ⚠️ O patamar de 1,20 da reta é o que eu entendo como mínimo para lance reto; a confirmar no projeto de prevenção.
- **Tela** — seção «Escada do mezanino» com «Em U · 16 m² no térreo» e «Reta · 13 m² no térreo»; a escolha vai na URL (`?e=reta`) e no link do croqui. **Croqui** — botões «Escada em u / Escada reta»; `EscadaMezanino` desenha os dois; o PDF leva «(escada reta)» no nome.
- **3D** — a reta com degraus, patamar, vigas, um pilar no patamar e guarda de vidro só do lado do vão; a abertura do guarda-corpo do mezanino segue a escada. Conferido por foto nas duas.
- **Testes** — teste da U com 1,50 e teste novo da reta (menor área que a U, chegada livre até o corredor, cardio igual, pilares fora). Suíte: **133 arquivos, 2.016 testes**, todos passando.
- **Planta do mezanino** (artefato https://claude.ai/artifact/LhCyVFQBe2foQH4Z6xjW7C, v4) atualizada para a U de 1,50.
- **Reversível** — a U de 2,40 está em `d55c116d`.
