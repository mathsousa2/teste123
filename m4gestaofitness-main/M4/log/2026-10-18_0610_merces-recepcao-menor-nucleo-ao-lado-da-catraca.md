---
data: 2026-10-18 06:10 UTC
titulo: Mercês — recepção 42,67 → 32,95 m²: elevador e escada do subsolo a 30 cm da catraca; vaga nova ao lado da rampa mantém 50/62 vagas; escada do mezanino fechada na U
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: núcleo x 18,75 → 16,48 (a 0,30 da última catraca), recepção −9,72 m² (medido); no subsolo a passagem de 1,55 vai para o lado da escada e entra uma vaga entre ela e a rampa; pilar x 24,70 → 22,43; sofá no vidro da esquerda; seletor de escada removido (só a U de 1,50); 2.016 testes
area: projetos
tipo: registro
---

- **Gustavo (18/10)**:
  - «vamos fechar na U, mas antes tenho outra alteração, preciso economizar espaço e a área da recepção ficou grande … do elevador até a catraca poderíamos diminuir um pouco»;
  - eu propus mover a porta (ele: «não entendi … por que isso economizaria?»), expliquei com esboço;
  - ele: «e se movermos o elevador e escada e deixarmos 30 cm da catraca?» — medi que perdia vagas (Atual 50 → 48, Ampliado 62 → 61);
  - ele: «conseguiríamos poupar vaga pelo menos?» — propus o rearranjo; ele: «isso».
  - Sobre o cardio: «não precisa arredondar» — fica 158,33 m².
- **Aplicado** (`mercesSubsolo.ts`):
  - `X_FIM_CATRACAS = 16,18`, `ELEVADOR.x = 16,48` (30 cm depois da catraca), `ESCADA.x = 18,68`; a recepção termina em x 21,18.
  - **Medido: 42,67 → 32,95 m² (−9,72)** nas duas versões. ⚠️ Na conversa eu tinha dito «~41» de hoje e «~31,6» depois, de cabeça; o programa mede 42,67 e 32,95.
- **Subsolo** (para não perder vaga):
  - `PASSAGEM_HALL` de 1,55 ao lado da escada (x 21,18–22,73) e `X_VAGA_RAMPA` = 22,75: uma vaga nova na fileira do núcleo, entre a passagem e a parede da rampa.
  - No Atual o corredor 1 virou três pedaços (só o trecho do elevador e da escada fica raso), e a vaga da fileira 2 que ficava em x 20,90 vai para x 21,20.
  - O pilar da beira da rampa (x 24,70) que caía na vaga nova foi para **x 22,43**, na linha entre a passagem e a vaga (a passagem estreita para 1,25 nesse ponto); os de x 20,60 que caíam na escada saem.
  - **Medido: 50 vagas (Atual) e 62 + 10 travadas (Ampliado), as mesmas de antes.**
- **Térreo** — o sofá foi para junto do vidro da esquerda (x 10,20–11,06, encosto na lateral); na frente do núcleo ele ficava na porta do elevador.
- **Escada do mezanino fechada na U** («vamos fechar na U») — o seletor «Escada do mezanino» saiu da tela e do croqui; `montar` ainda aceita "reta", sem uso.
- **Conferido** — fotos do 3D (recepção e subsolo) e do croqui (folhas 2 e 3). Suíte: **133 arquivos, 2.016 testes**, todos passando.
- **Reversível** — o núcleo em x 18,75 está em `ea887ecc`.
