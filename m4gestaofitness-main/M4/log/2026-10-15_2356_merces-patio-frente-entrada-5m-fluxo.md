---
data: 2026-10-15 23:56 UTC
titulo: Mercês — sai o jardim; pátio de manobra na frente com 10 vagas a 1,50 m da academia e calçada de 1,50; entrada e rampa de 5,00 m em mão dupla; fluxo de carros calculado e desenhado
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: fachada em y 11,60 (o dente da rampa ficou com 5 m); pico estimado de 42 entradas + 42 saídas por hora (34 + 34 na rampa) contra 300/h por faixa; permeável cai para 54 m² (3,5%), abaixo do mínimo legal — marcado com ⚠️; 132 / 2.002 testes
area: projetos
tipo: registro
---

- **O que o Gustavo disse (15/10)**:
  - «não é obrigatório esse jardim. tire, coloque as vagas a 1,5 m da academia respeitando o recuo de passagem de pedestres frontal de 1,5 m fazendo uma faixa. e também arrume a largura da entrada do estacionamento e calcule o fluxo de carros por dentro entre a entrada e saída»;
  - antes, sobre a largura, quando perguntei de novo: «já falamos nisso».
- ⚠️ **Erros meus registrados**:
  - perguntei duas vezes se a rampa ficava com 3,50 ou 5,00 m. Ao pedir para «arrumar», ele confirmou a mudança que eu tinha proposto (5,00, mão dupla);
  - o preview não atualizava no Chrome dele. Pela Vercel (`get_deployment`), o `dpl_EQwv…` era o commit certo (`882e632e`, READY 20:41). Ele abriu pelo alias `m4-repo-git-preview-m4-gestao-fitness.vercel.app`. A causa provável é o cache do domínio fixo no navegador; o `?sw=off` não resolveu.
- **A frente agora** (`TERREO`), da rua para a fachada:
  - o pátio de manobra de 5,10 m (`kind: "patio"`), com balizadores no alinhamento;
  - **10 vagas de 2,20 × 5,00** de frente para a academia, 5 de cada lado da faixa de 1,50;
  - a calçada de 1,50 ao longo da fachada (`kind: "calcada"`);
  - a faixa de pedestre de 1,50 da calçada da rua até a porta.
- **Acesso** — um só, de **5,00 m**, na divisa direita (x 25–30), mão dupla: entra pela faixa da direita, sai pela da esquerda; serve o pátio e a rampa.
- **Rampa** — 5,00 m, mão dupla, 16 m a 20%. O dente da academia passou a 5,00 × 13,00, e para manter 1.087 m² a fachada foi de y 12,25 para **y 11,60**. O subsolo ficou com 1.152 m², sempre 42 vagas.
- ⭐ **Fluxo** (`FLUXO` em `mercesSubsolo.ts`, estimativa):
  - as 52 vagas girando com permanência média de **1h15** dão **42 entradas + 42 saídas por hora** no pico; pela rampa, **34 + 34** (um carro a cada ~2 min em cada sentido);
  - capacidade conservadora de **300/h por faixa** (um carro a cada 12 s): o pico usa **14%** da faixa de entrada, sem fila na rua;
  - percursos: da rua até o pé da rampa, 27,60 m; do pé da rampa até a vaga mais longe, corredor 2 **31 m**, corredor 3 **41 m**, corredor 1 **64 m** (pela passagem da esquerda; é o mais longo);
  - tudo em mão dupla (rampa, pista e corredores de 5,00). Os corredores não têm saída na parede esquerda: o carro estaciona de frente e sai de ré.
  - **No 3D**: setas brancas no piso, uma por faixa, à direita de quem anda (acesso, rampa, pátio, pista, os três corredores e a passagem).
- ⚠️ **Permeabilidade** — sem o jardim, sobra só a ponta do fundo à esquerda: **54 m² (3,5%)**, abaixo dos 20% e do mínimo de 10% do art. 81, § 2º. Avisei o Gustavo e fiz como ele pediu; a medida «Permeabilidade» diz isso. Saída a validar: pátio e vagas em piso semipermeável sobre solo natural.
- **Testes** — 18 em `mercesSubsolo.test.ts`: frente, entrada de 5 m, fluxo abaixo da capacidade, ordem dos percursos. Total **132 / 2.002**.
- **Reversibilidade** — total.
