---
data: 2026-12-01 18:30 UTC
titulo: Nota para marca pequena (Nation) — testada em 3 versões, nenhuma passou nos 4 casos; mistura fica DESLIGADA
estado: NÃO no main — ramo estudo-termometro-marcas, commit 92bd75ce LOCAL (GitHub fora do ar às 18h30 UTC; enviar depois)
resumo: simulação Bio Ritmo/Bodytech com 2–3 unidades (20–40 sorteios): segmento premium 76→85 / 77→74; vizinha por distância = Smart Fit 18/20 (77→56); vizinha por nota = premium certa, 77→85 / 77→73–75; critério «ligar se passar» → desligada, Nation sem nota
area: estudo
tipo: registro
---

- **Pergunta dele**: «quanto mais unidades mais parâmetro? Nation é muito desenvolvida com poucas unidades — ajustar sem desbalancear?». Resposta: a nota é por marca e calibrada numa régua comum (marca grande não rouba peso); o tamanho afeta a ESTABILIDADE (pequena) e a GENERALIDADE (grande).
- **Versão 1 — completar com o segmento** (peso n/(n+K0)): Bio Ritmo 2 unid. 76% → 85% (39/40), 3 unid. 73 → 84; Bodytech 77 → 74, 78 → 75. Com K0 = 5 e 3: Bodytech −2 e −1 — perda menor, não zero.
- **Versão 2 — vizinha automática pela distância**: escolheu Smart Fit em 18/20 (é grande e genérica) → Bio Ritmo 77% → 56%. Vício de tamanho.
- **Versão 2 corrigida — vizinha pela nota (régua comum)**: escolhe a premium certa (Bodytech↔Bio Ritmo, 20/20), mas é a mesma coisa da versão 1: Bio Ritmo +8–10, Bodytech −2 a −4. As duas premium ficam em lugares diferentes uma da outra.
- **Decisão (critério dele: «ligar se passar»)**: não passou → `opcoesTermometro.mistura = false`; código documentado no termometroMarcas.ts; Nation e Selfit sem nota (comparação unidade a unidade). Religar quando a Nation crescer e der para testar com ela mesma.
- Ele perguntou se os critérios não eram densidade, habitantes e renda per capita/domiciliar: são (moradores no raio fixo = densidade; renda pc; % B2+ e % A = renda domiciliar em faixas) + empregos 50+, moradores/academia, metrô/trem, shopping. Ele dispensou o teste só com 4 critérios.
- tsc limpo; vitest 152 arquivos / 2.137 testes.
- **Reversibilidade**: chave de uma linha.
