---
data: 2026-10-15 23:41 UTC
titulo: Mercês — o prédio encostado no fundo e 10 vagas de frente para a rua (52 no total); permeável cai para 16,1% pela redução do art. 81, § 2º
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: fachada em y 12,25 e fundos em y 50; academia, mezanino e subsolo iguais, deslocados 7,25 m; permeável 250 m² (jardim da frente 196 + sobra do fundo 54), acima do mínimo de 10% (155 m²) com a Quota Ambiental de 0,44 para 0,53; 132 / 2.000 testes
area: projetos
tipo: registro
---

- **O que o Gustavo disse (15/10)**:
  - sobre a faixa do fundo no 3D: «isso virou área desperdiçada? se puxarmos a construção pra trás, conseguiríamos usar a frente para vagas frontais, concorda?»;
  - depois da minha resposta (que aquela faixa era a área permeável obrigatória, com três opções de vagas na frente): «não precisa disso, pode tirar essa área permeável».
- ⭐ **A lei não deixa zerar a permeabilidade** — o art. 81 obriga todo lote a ter a taxa. O § 2º deixa reduzi-la em **até 50%** (lote > 500 m², fora de ZEPAM/ZPDS), desde que a Quota Ambiental suba na mesma proporção. Avisei o Gustavo e desenhei com o mínimo possível dentro disso. **Erro meu de antes:** na proposta anterior, tratei os 20% como fixos. Não tinha lido o art. 81, § 2º.
- **O desenho**:
  - `FUNDOS = 50` (o canto de trás da divisa direita; na esquerda sobram até 3 m, porque o fundo é inclinado); a fachada sai da área: `FRENTE = 50 − (1.087 + 3,5 × 13) ÷ 30 = 12,25`;
  - academia (1.087), mezanino (440) e subsolo (1.133 m², 42 vagas) iguais, só deslocados 7,25 m (as fileiras agora são medidas a partir da fachada);
  - a rampa começa na fachada, em y 12,25;
  - na frente: **10 vagas de 2,20 × 5,00** de frente para a rua (5 de cada lado da faixa de 1,50 até a porta; as duas das pontas são de idoso), o jardim e o patamar da rampa.
- **Números**:
  - **52 vagas** (10 da rua + 42 no subsolo, 4 de idoso);
  - permeável **250 m² = 16,1%** (jardim da frente 196 + sobra do fundo 54), acima do mínimo de 10% (155 m²);
  - Quota Ambiental exigida de **0,53** em vez de 0,44 (`QA_EXIGIDA`);
  - TO 0,70, CA 0,98, sem outorga;
  - afloramento do subsolo no fundo: **5,54 m** (ainda abaixo dos 6 m do art. 68).
- ⚠️ **Riscos**:
  - os fundos encostados também dependem do art. 66, II (o vizinho do fundo encostado, GeoSampa 2014);
  - a Quota Ambiental de 0,53 tem de ser cumprida no projeto (telhado verde, árvores, reservatório).
- **Conferido em print** (dev): três quartos com carros, recuos com o painel de medidas, planta do subsolo.
- **Testes** — `mercesSubsolo.test.ts` com 16: prédio no fundo, permeável entre 10% e 20% com a QA proporcional, 10 vagas da rua sem cruzar a faixa nem a rampa, 52 vagas. Total 132 / 2.000.
- **Reversibilidade** — total.
