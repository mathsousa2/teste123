---
data: 2026-10-15 13:43 UTC
titulo: Santana com 56 vagas livres — 11 da farmácia e 45 da academia — com fileira de frente para a Moreira em patamares e corredores no sentido do fundo; acabaram as travadas
estado: NÃO no main — ramo projetos-santana; no preview fixo (ver a pendência do alias)
resumo: Santana v3: 13 vagas de frente para a Moreira no recuo, em patamares (5 da farmácia), 6 da farmácia na Ramal, miolo com C1 + 2 corredores no sentido do fundo e fileiras R até a divisa; 56 vagas (11 farmácia, 45 academia), nenhuma travada; 1.980 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — «não dá pra aumentar a quantidade de vagas com uma boa disposição? preciso de pelo menos 10 a 12 vagas para farmácia e no mínimo 40 vagas pra academia». A versão anterior tinha 47 vagas: 6 da farmácia, 33 livres da academia e 8 travadas.
- **Fileira da Moreira** — são 13 vagas de 2,20 × 5,00 de frente para a rua, no recuo de 5 m, como as «vagas da rua» da Vila Prudente. A rua sobe 14,5%, então cada vaga é um patamar plano no nível da calçada no meio dela, 0,32 m acima da vizinha, e o muro de arrimo do térreo fica atrás. As 5 mais perto da esquina são da farmácia. ⚠️ A Moreira é via estrutural N3, então essas vagas dependem de aval da CET. O talude ajardinado do recuo deixou de existir.
- **Miolo** — o corredor C1 entra pela Ramal e atravessa o lote. Dele saem **dois corredores de 5 m no sentido do fundo** (x 28,2–33,2 e 14,2–19,2), com as fileiras R1 a R4 de vagas deitadas até a divisa dos fundos. Os grupos das fileiras são 3 + 2 + 3 + 2 vagas, com vãos de 30 cm nas linhas de pilar 26,26 · 33,16 · 37,86. As colunas x 12,65 · 19,55 · 26,45 · 33,35 ficam dentro das fileiras e nunca nos corredores; o balanço do fundo da laje caiu para 1,35 m. **Nenhuma vaga travada.**
- **Números** — **56 vagas**:
  - farmácia: 11 (6 na Ramal e 5 na Moreira), dentro do pedido de 10–12;
  - academia: 45, contra o mínimo de 40;
  - 3 de idoso.
- ⚠️ **Permeabilidade** — sobra 107 m² de jardim (a faixa de 2,30 m junto da Ramal e o canteiro junto do vizinho), contra 330 exigidos, então faltam ~223 m². Seria piso drenante nas vagas descobertas, a validar.
- **Testes** — 130 arquivos / **1.980 testes** (base 1.966 + 14 de Santana). `tsc` limpo, build ok; prints conferidos (frontal com carros, aérea, planta).
- ⚠️ **Pendência do preview** — os envios de 10:25 e 10:29 (commits só do `preview`, `e343baa9` e `b2d72e89`) não apareceram no domínio fixo para o Gustavo, e o primeiro (`f4b1b6df`) apareceu. O conector da Vercel dá 403/404 para o `m4-repo`, e a CLI não está no Mac, então a causa **não foi medida**. Pedi a ele o status do deploy no painel.
- **Reversibilidade** — total, só ramo e preview.
