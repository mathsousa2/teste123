---
data: 2026-10-16 14:26 UTC
titulo: Mercês — galeria das salas do mezanino de 1,50 para 2,50, recovery com corredor de 2,00; no ampliado o mezanino fica vazio (só a laje de 460 m²)
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Pedido do Gustavo** — «precisamos pelo menos de 2,5m de corredor de acesso para salas, e tambem ajuste a sala de recovery precisamos apenas de 2m de corredor dentro dela».
- **Antes disso, o 460 m²** — ele mandou print da produção (440 m²) pedindo 460 «levemente mais largo, não mais extenso em direção à fachada»; já estava no preview desde 138171d6 (laterais 6,49 → 7,41 m, começo em y 24,6 inalterado). Só faltava a descrição da rota `projetos.merces.tsx` (dizia 440): corrigida em 26c3f6d4.
- ⚠️ **Erro meu** — comecei a mudança no `main` (que não tem o cardio/salas de 16/10) antes de ver que o trabalho do dia estava em `projetos-santana`; desfiz sem commit.
- **`GALERIA` = 2,50** em `src/lib/projetos/mercesSubsolo.ts`; salas com `W − 2,50` de fundo. Medido no atual: salas de 4,91.
- **Recovery** — `RECOVERY_W` = 0,10 + 2,00 (cadeira) + 2,00 (corredor) = 4,10, encostado na divisa direita; 7,60 × 4,10 = 31,2 m² (era 45, corredor de 3,81). Na frente dele a galeria fica 3,31.
- **Consequências medidas no atual** — vestiários não cabem mais com 50 m² cada + escritório: viraram a lateral esquerda dividida ao meio, **48,9 m² cada** (`lVest = min(50/SALA, L/2)`), sem depósito; escritório (12,0) foi para a direita; sala fitness caiu de 73 para **48,4 m²**.
- **Ampliado** — laterais de 5,57 m deixavam salas de 3,07 e o recovery invadindo a galeria. Perguntei; resposta: «tire tudo que esta no mezanino e deixe apenas os 460m2». `SALAS_MEZ`, `CADEIRAS_RECOVERY` e `CARDIO` vazios no ampliado; ficha sem galeria; escada mantida (é o acesso). ⚠️ Interpretei como só no ampliado (a pergunta era sobre ele) — confirmar.
- **Testes** — 26/26 em `mercesSubsolo.test.ts` (novo: ampliado vazio); build ok.
- ⏳ **Main** — nada disso está em produção; depende do «pode publicar».
