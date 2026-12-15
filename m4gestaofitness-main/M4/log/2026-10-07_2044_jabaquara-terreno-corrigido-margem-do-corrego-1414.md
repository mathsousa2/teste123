---
data: 2026-10-07 20:44 UTC
titulo: Jabaquara — terreno corrigido para 1.414,4 m² (margem do córrego, não a curva da escritura); a laje antiga ficava a 1,41 m do córrego e foi refeita
estado: NÃO no main nem no GitHub — ramo local projetos-jabaquara, aguardando a aprovação do Gustavo no localhost
resumo: a divisa esquerda é a margem do córrego (camada RIOS E CORREGOS): 1.414,4 m² contra 1.414,53 do quadro; laje refeita com 7 lados, 800,2 m², fundo em y 30,40, parede esquerda reta em x 2,25; 48 vagas (eram 50)
area: projetos
tipo: registro
---

- **Pergunta do Gustavo (07/10)**: «por que a área está divergente da área remanescente de 1414 m?» (o modelo mostrava 1.364 m²).
- **Erro do assistente**: na primeira versão usei como divisa esquerda a linha da camada «ESCRITURA» (a curva da matrícula) e escrevi no código e no registro anterior que os ~50 m² «devem estar na divisa do córrego, a conferir com o topógrafo» — uma suposição apresentada como explicação, sem medir. Eu tinha visto a linha da margem na camada «RIOS E CORREGOS» começar em (0, 0) e concluí, sem medir a distância, que ela coincidia com a da escritura.
- **Medição**: fechando o contorno com cada linha longa do lado do córrego — margem do córrego (RIOS E CORREGOS, 48,5 m): **1.414,7 m²** (simplificada: 1.414,4) contra 1.414,53 do quadro; escritura: 1.364; muro (CONSTRUCOES): 1.174; margem de fora: 1.514. A margem fica até **5,1 m para fora** da escritura perto da rua (y ≈ 12) e **entra ~1,4 m** no fundo.
- **Consequência**: o canto de trás à esquerda da laje antiga (10,59; 30,75) ficava a **1,41 m** do córrego — dentro do recuo de 3 m. Laje refeita no contorno novo dos recuos (952 m²; 903 com a fachada em y 6,50): parede esquerda reta em x 2,25 (linha da recepção) até y 20,52, depois por dentro da linha dos 3 m do córrego; fundo reto em **y 30,40** para dar **800,2 m²**; 7 lados; fachada 31,03 m igual. Duas vagas da fileira do fundo à esquerda saíram (a margem entra ali): **48 vagas** (11 na rua). TO 0,57; CA ≈ 1,19; outorga sobre ~266 m².
- **Código**: `DIVISA_CORREGO` nova em `src/lib/projetos/jabaquara.ts` (16 pontos, Douglas–Peucker 5 cm sobre os 35 da margem) e `LOTE` montado com ela; `PROJECAO`, `FUNDOS`, `RECUOS` e o corredor de trás (x 7,60) refeitos; a cena usa a mesma divisa para o canal e a margem de concreto. Testes: área ≈ 1.414,53 (< 1 m²), 48 vagas.
- **Medido**: `tsc --noEmit` limpo; vitest 112 arquivos, 1.634 testes passando; `tela-teste` em routeTree.gen.ts = 0; captura da vista aérea conferida.
- **Reversibilidade**: tudo em ramo local, nada publicado; voltar é `git revert` deste commit.
