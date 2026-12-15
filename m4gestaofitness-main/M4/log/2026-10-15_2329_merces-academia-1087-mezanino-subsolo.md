---
data: 2026-10-15 23:29 UTC
titulo: Mercês refeito — academia de 1.087 m² no térreo (10 m de pé-direito, divisa a divisa), mezanino de 440 m² em U, 42 vagas no subsolo, no relevo do GeoSampa; a versão anterior foi para /projetos/merces2
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: novo módulo mercesSubsolo (lib + cena + tela, casca da de Santana); TO 0,70, CA 0,98 (sem outorga), permeável 389 m², subsolo 1.133 m², rampa 16 m a 20% com o dente 3,50 × 13,00 na academia; laterais encostadas dependem do art. 66, II; 132 / 1.999 testes
area: projetos
tipo: registro
---

- **Pedidos do Gustavo (15/10)**:
  - «preciso alterar esse projeto porque também tem declive [...] quantos m² posso fazer de subsolo nesse?» (ver o registro `_merces-declive-e-subsolo`);
  - depois, «quero o "térreo" 1087 m² de academia com 10 m de pé direito com 440 m² de mezanino em todos os lados menos na frente (fachada)»;
  - sobre o recuo: «uma vez ouvi dizer que o recuo de 3 m da construção é só acima de 10 m, algo do tipo».
- ⚠️ **Erro meu registrado** — propus «subsolo com as vagas, térreo livre» e o Gustavo disse «pode fazer». Só ao desenhar fiz a conta: o total cairia de 62 para ~42 livres + 10 travadas. Parei e avisei antes de construir, com três caminhos. Os 1.087 m² de academia no térreo resolveram a questão: o estacionamento só cabe no subsolo.
- ⭐ **O recuo lateral (Lei 16.402, art. 66, e Decreto 57.521, art. 7º)** — vale a altura do prédio **inteiro**, medida do perfil natural. Até 10 m, sem recuo; acima, 3 m de baixo até em cima. A regra «só acima de 10 m» não existe na lei atual. O recuo é dispensado na extensão da divisa ocupada por edificação do vizinho (art. 66, II; decreto, art. 7º, I, com fotos ou levantamento). Também há dispensa para declive de mais de 20% entre testada e fundo (decreto, art. 8º); aqui são ~10%, então não vale. **GeoSampa `edificacao` (2014):** construção encostada na divisa esquerda (y 0–55), na direita (y 0–46) e no fundo. Desenhei de divisa a divisa, com ⚠️ na medida «Laterais». Com 3 m, caberiam ~1.047 m².
- **Programa** (`src/lib/projetos/mercesSubsolo.ts`):
  - academia `PROJECAO`: x 0–30, y 5–42,75, menos o dente da rampa (x 26,5–30, y 5–18) = **1.087 m²** (TO 0,70 — a máxima; 0,7 × 1.554 = 1.087,8);
  - mezanino em U, faixas de **6,65 m** nas laterais (de y 18 ao fundo) e no fundo = **440 m²**, piso em +5,00;
  - cobertura em +10,00, platibanda até +11,80; do chão natural do fundo são 16,58 m;
  - CA 0,98: **sem outorga**.
- **Subsolo** — piso em −3,20 (livre de 2,90), x 0–30, y 5–42,75 = **1.133 m²**:
  - rampa de 3,50 m na divisa direita, de y 5 a 21 (**16 m a 20%**), a céu aberto até y 18 (de onde passam 2,30 m livres sob a laje de 30 cm);
  - três corredores de 5,00, pista de 5,00 na direita, passagem de 5,00 na esquerda entre os corredores 1 e 2;
  - pilares a cada 3 vagas (x 6,8 · 13,7 · 20,6 · 24,7), sem pilar no meio da academia;
  - **42 vagas** de 2,20 × 4,50 (2 de idoso), núcleo de escada e elevador de 4,40 × 4,50 no canto de trás à esquerda;
  - afloramento de 4,78 m no fundo (art. 68 só pede recuo acima de 6 m).
- **Permeável** — 389 m² (exige 311): jardim da frente 118 + fundo 272, em terra, fora do subsolo.
- **Relevo** — `terreno(x, y) = 788,93 + 0,0162 x − 0,1054 y − 789,20` (mínimos quadrados de 170 pontos das curvas dentro do lote, erro médio 0,54 m); ±0,00 = 789,20 (art. 61: a menos de 1 m da média das pontas da testada).
- **Cena** (`src/components/projetos/merces/subsolo/cena.ts`, casca da de Santana, sem espelho) — rua no padrão, relevo, vizinhos encostados com as alturas do cadastro, muro do subsolo aflorando no fundo, rampa, fachada de vidro de 10 m, mezanino com guarda-corpo de vidro, telhado em duas águas. Camadas: subsolo, térreo, mezanino, fachadas, cobertura. Cotas: terreno, recuos, alturas, térreo, mezanino, subsolo.
- **Rotas** — `/projetos/merces` → `MercesSubsoloTela`; a versão anterior (dois andares de 760, 62 vagas) ficou em **`/projetos/merces2`**, para comparar. `/projetos/mercespharma` não mudou.
- **Conferido em print** (dev): três quartos, frontal, aérea com a cota do mezanino, planta do subsolo, cota do térreo e dos recuos, vizinhos e carros. A primeira vista três quartos com vizinhos batia no telhado de um vizinho do outro lado da rua; subi a câmera e tirei os vizinhos daquele caminho.
- **Testes** — `mercesSubsolo.test.ts` (15): relevo, art. 61, 1.087/440, U do mezanino, TO/CA/outorga, recuos, permeável, rampa e pé-livre, afloramento, 42 vagas, sobreposições, pilares, vaga abrindo para corredor, números e travas da tela. Total **132 / 1.999**.
- ⚠️ **Pendências**:
  - aceitação do art. 66, II pela Prefeitura;
  - levantamento planialtimétrico;
  - segunda saída de emergência do subsolo e do mezanino (não desenhada);
  - os arts. 62 e 63 na versão consolidada de 2024;
  - a exportação DXF leva a planta do subsolo.
- **Reversibilidade** — total.
