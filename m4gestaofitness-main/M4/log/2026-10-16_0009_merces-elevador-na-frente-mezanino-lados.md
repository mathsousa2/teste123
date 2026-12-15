---
data: 2026-10-16 00:09 UTC
titulo: Mercês — sai o núcleo de escada e elevador dos fundos; um elevador só, do subsolo ao térreo, atrás da porta da academia; áreas de cada lado do mezanino; a versão de duas rampas de 3 m foi descartada
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: elevador de 2,20 × 2,40 na vaga da fileira 1 atrás da porta (x 11,50), sem ligação com o mezanino; o subsolo ganha 1 vaga (43; total 53); mezanino: laterais de 164,8 m² cada e fundo de 110,4 m²; 132 / 2.003 testes
area: projetos
tipo: registro
---

- **O que o Gustavo disse (15/10)**:
  - sobre o bloco no fundo do subsolo: «isso aqui é o elevador e escada?»;
  - depois, «não posso ter isso conectado com o mezanino»;
  - sobre a comparação que pediu (uma entrada e uma saída de 3 m, uma de cada lado): «verdade, deixa assim que é melhor» — fica o acesso único de 5 m em mão dupla;
  - «só precisamos remanejar o local da escada/elevador [...] preciso apenas de um elevador que deixe no térreo da academia o mais próximo possível da recepção, e não nos fundos ligado com o mezanino. dúvida: cada lado do mezanino ficou com quantos m²? contando com o que tem hoje de elevador/escada e sem».
- **A comparação das duas rampas de 3 m** (calculada, não desenhada):
  - mesmas 52 vagas (42 no subsolo + 10 na frente, estas com 4,50 de fundo para o pátio manter 5 m);
  - fachada de 24 m centralizada e 43 cm mais à frente;
  - circuito de mão única, sem cruzamento;
  - em contra: duas rampas, dois portões e duas guias rebaixadas; 3 m é largura justa (o mínimo do Código de Obras ficou para a arquiteta);
  - a carga por faixa é igual (42 de 300/h). Descartada pelo Gustavo.
- **Elevador** (`ELEVADOR` em `mercesSubsolo.ts`):
  - na vaga da fileira 1 do subsolo que fica atrás da porta da academia (x 11,50–13,70): caixa de 2,20 × 2,40 encostada na parede da frente e o hall aberto para o corredor 1;
  - na academia a caixa vai até +3,00, sem ligação com o mezanino (que só começa no dente, em y 24,6);
  - as duas vagas ao lado viram de idoso;
  - as duas vagas que o núcleo antigo ocupava na fileira 5 voltam: subsolo **43**, total **53** (pico de 42 + 42/h).
- ⚠️ **Sem escada** — a rota de fuga do subsolo (escada de emergência) ficou para a arquiteta e os bombeiros; a medida «Elevador» avisa.
- **Mezanino por lado** (`MEZANINO_LATERAL`, `MEZANINO_FUNDO`):
  - **cada lateral 164,8 m²** (6,49 × 25,40), **fundo 110,4 m²** (17,03 × 6,49) = 440;
  - o núcleo antigo (4,40 × 4,50 = 19,8 m²), quando subia até o mezanino, tirava isso da lateral esquerda: **145,0 m²**. Agora a esquerda fica com os 164,8.
- **Conferido em print** (dev): a cota do mezanino com as três áreas no painel, e a caixa do elevador logo atrás da porta; planta do subsolo com o elevador na fileira 1.
- **Testes** — 19 em `mercesSubsolo.test.ts`: elevador atrás da porta e fora do mezanino; laterais + fundo = 440; 53 vagas. Total 132 / 2.003.
- **Reversibilidade** — total.
