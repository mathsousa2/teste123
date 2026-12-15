---
data: 2026-10-06 19:14 UTC
titulo: Mercês — projeto novo em /projetos/merces, 1.554 m² em duas matrículas, 52 vagas (10 da farmácia)
estado: NÃO no main — ramo projetos-merces (a99a6ef8), aguardando PR
resumo: Rua N. Sra. das Mercês 839/847 (matr. 141.610 + 25.016, 1.554 m², ZM); releitura do VP publicado — farmácia 200 m² à direita 2,18 m à frente, recepção 80, andares 2 × 760 (24 × 31,67), 52 vagas, TO 0,51, CA 1,16
area: projetos
tipo: registro
---

- **Pedido do Gustavo (06/10)**: «preciso montar um projeto como fizemos com o /shopping/», academia com 80 m² de recepção no térreo, 1º e 2º andar de 760 m², farmácia de 200 m² «assim como /vilaprudente/», resto do térreo em vagas. Depois: «o carro entra onde ficar melhor a disposição e quantidade de vagas, preciso apenas de 10 a 12 vagas frontais para a farmácia» e «a farmácia fica na direita assim como vila prudente e um pouco a frente». Endereço escolhido: `/projetos/merces`. Recuos dos andares: «igual à VP» (5 / 3 / 3 m).
- **Terreno (matrículas lidas no PDF)**: 141.610 (nº 851, hoje 839) 20,00 × 53,00 (esq.) / 51,80 (dir.), 1.048 m² — fecha exato como trapézio; Av.3 diz que confronta à direita com o nº 847. 25.016 (nº 859, «847») 10,00 × 50,00 / 51,20, 506 m² — também fecha. Soma **1.554 m²** (teste).
- ⚠️ **Contradição registrada, não resolvida**: na divisa comum o 851 diz 51,80 e o 847 diz 51,20 (60 cm). A 25.016 não diz qual lado tem 51,20; o desenho põe 51,20 na divisa comum e 50,00 à direita, com um degrau em x 20. Conferir no levantamento planialtimétrico. A fileira de fundo (4,50 m) foi feita para caber mesmo se os lados estiverem trocados.
- **Zoneamento (GeoSampa, SQL 049.115.0133-2)**: ZM, PA 6, MQU, via local; CA 0,30/1/2; TO 0,70; gabarito 28 m; recuo frontal 5 m; lateral/fundos 3 m acima de 10 m; permeabilidade 0,20; QA 0,44.
- ⭐ **Disposição (releitura do portal-b-meio da VP)**: frente com totem a 1,00 m, 5 vagas + faixa 1,50 + 5 vagas (11 não cabem: 24,20 + 1,50 > 25 m); farmácia x 9,86–25 × y 6,5–19,71 (15,14 × 13,21 = 200 m²), 2,18 m à frente da fachada; recepção x 3–9,86 × y 8,68–20,35 (6,86 × 11,67 = 80 m²); pista de 5 m na divisa direita (lote do 847) — à esquerda dava o mesmo número na frente; fileiras A/B/C de 5,00 m e D de 4,50 m a céu aberto até o fim da pista; **52 vagas, 10 farmácia, 42 academia, 0 travadas** (teste).
- **Laje dos andares**: 24 × 31,67 = 760 m², fachada em y 8,68, fundos em y 40,35 — parada antes do corredor dos fundos porque um pilar ali cairia no meio dele (o recuo permitiria até 47,36).
- **Índices**: TO 0,51 (793 m² de projeção); CA 1,16 (1.800 m² computáveis estimados, garagem fora) → ⚠️ outorga onerosa sobre ~246 m². ⚠️ **Permeabilidade não fecha**: exige 311 m², o jardim do fundo dá ~59 m²; o resto teria de ser piso drenante nas vagas descobertas — a validar com o arquiteto.
- ⚠️ **Porta da farmácia**: a regra obriga perguntar. Perguntei; o Gustavo escolheu «te digo a posição» mas respondeu só «na direita e um pouco a frente». Ficou no centro da fachada (x ≈ 17,43), como na VP, com o recuo de 1,50 m e a faixa até ela — confirmar com ele.
- **Código**: `src/lib/projetos/merces.ts`, `src/components/projetos/merces/{cena.ts,MercesTela.tsx}` (cópias adaptadas das da VP: laje retangular, lote das matrículas, vizinhos genéricos), `src/routes/projetos.merces.tsx`, teste `merces.test.ts` (10 testes). `plantaDxf`/`baixarProjeto` aceitam `lote`/`projecao`/`fundos` opcionais — a saída da VP não muda (mesmo xMax e mesmo y do título).
- **Medido**: `tsc --noEmit` limpo; suíte 111 arquivos, 1.617 testes passando (no worktree); `vite build` ok; `tela-teste` no routeTree = 0; página aberta no dev e conferida em captura (três quartos, planta com cotas, aérea).
- **Pendências**: PR do ramo `projetos-merces`; porta da farmácia; divisa comum de 60 cm; permeabilidade; vizinhos reais (sem levantamento do entorno).
- **Reversibilidade**: porta — tudo em arquivos novos num ramo; a única mudança em código compartilhado (`dxf.ts`, `exportar.ts`) é um parâmetro opcional que a VP não passa. O registro vai no ramo, como o de Petrópolis (`9cdd87f4`), e chega ao `M4/log/` do main no merge.
