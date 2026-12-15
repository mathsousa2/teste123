---
data: 2026-11-27
titulo: Concorrência · porte pelo IPTU
estado: preview (não no main)
resumo: 1.401+ m² porte grande / 1.000–1.400 porte próximo (Gustavo); migration 0127 APLICADA; cards de agregador sem repetir número
area: estudo-de-ponto
tipo: build
---
- Decisão do Gustavo: Gaviões entra com no mínimo 1.500 m²; porte próximo = 1.000 a 1.400 m²; porte grande / cuidado = 1.401 m² ou mais. Mockup v4 aprovado.
- Fonte: regiao_lote (IPTU, só a capital; 2,07 mi lotes): lote com área a até 20 m do ponto. «Não sei» fora da capital, sem lote (shopping/galeria) ou prédio com várias unidades — nunca a área do prédio todo.
- Cobertura medida (capital, com musculação): bairro 962 de 1.196 (80%); redes 225 de 374 (60%). Capital: 69+52 acima de 1.500; 45+82 de 1.000 a 1.500.
- Migration **0127_regiao_concorrencia_porte_iptu APLICADA** 27/11 ~17h35 (iptu + capital nos «pontos»). Reversível: reaplicar 0126.
- Tela: selo no nome (cor no fundo, texto em --foreground), filtro «Porte próximo ou grande», card do resumo (só o que existe — «0 grandes» era ruído, Gustavo), seção «Porte pelo IPTU» na ficha.
- Cards Wellhub/TotalPass: número não se repete embaixo; «nenhuma aceita» no zero (Gustavo).
- Preview c00a918b. Cópia limpa: 153 / 2.159 testes, build ok, tela-teste 0.
