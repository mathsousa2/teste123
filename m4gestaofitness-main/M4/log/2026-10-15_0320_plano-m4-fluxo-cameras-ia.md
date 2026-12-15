---
data: 2026-10-15 03:20 UTC
titulo: Plano do módulo M4 Fluxo — câmeras com IA para fluxo, frequência por modalidade e ocupação da musculação × professores
estado: DESENHADO, NADA IMPLEMENTADO — só plano e deck de 12 slides
resumo: Fluxo no Care com 3 frentes (porta, coletivas, musculação) + semáforo alunos/professor via Legal + Human; só números saem da unidade; nada implementado
area: care
tipo: registro
---

- **Reversibilidade** — total e sem custo: nada foi criado no código nem no banco; só o deck (artifact privado) e este registro.

- ⭐ **O pedido** — o Gustavo quer câmeras com IA nas unidades para "controlar o fluxo de pessoas e também de frequência por modalidade de aulas na sala de aulas coletivas", e depois um "mapa de calor da academia na sala de musculação para eu saber se meu atendimento em relação ao número de professores está mais do que o necessário ou menos".
- **Decisão: encaixe no Care, como "Fluxo"** — é operação física da unidade, ao lado de `care.estrutura` e `care.equipamentos`. Nenhuma rota ou tabela foi criada.
- **Decisão: câmera pronta primeiro, IA própria só onde precisar** — o Gustavo perguntou "é necessário uma i.a própria? pra que?". Resposta registrada: não para a porta (câmera contadora de fábrica entrega números por API); talvez para a sala de coletivas e a musculação, se a câmera não exportar contagem por área (aí YOLO num mini PC local, sem treinar nada).
- **Decisão: só números saem da unidade, sem reconhecimento facial** — vídeo processado no local; contagem anônima; identidade do aluno vem da catraca/EVO. Motivo: custo de vídeo em nuvem e LGPD (biometria é dado sensível).
- **Três frentes** — (1) porta: câmera zenital, entradas/saídas, lotação ao vivo, × catraca = carona; (2) coletivas: grande-angular, contagem alguns minutos após o início, × grade de aulas × `evo_checkin_dump.modalidade`; (3) musculação: olho de peixe 360°, ocupação a cada 15 min + mapa de calor por área (pesos livres, máquinas, cardio, funcional).
- ⭐ **Indicador principal: semáforo alunos por professor**, hora a hora, com meta e piso configuráveis por unidade (exemplo usado: 15 e 8 — ilustrativo, não decidido).
- **Decisão do Gustavo sobre a fonte dos professores** — "sobre a escala isso no Legal com os contratos e o Human com o controle de ponto sincronizado (api) já vamos ter os dados de maneira assertiva". Logo: quem é professor vem de `legal_contratos` (`tipo`/`perfil`/`posicao`/`unit_id`); presença real vem do ponto do Human, não da escala planejada.
- **Proposta técnica (nomes a validar)** — tabelas `fluxo_dispositivos`, `fluxo_contagens`, `fluxo_ocupacao`, `fluxo_metas`; endpoint `POST /api/public/fluxo` com token por dispositivo, idempotente por dispositivo + instante.
- **Fases** — 1 porta (piloto numa unidade, 2 semanas validando contra a catraca) → 2 coletivas → 3 musculação → 4 semáforo (depende do Human).
- **Deck para a equipe de desenvolvimento** — 12 slides: https://claude.ai/artifact/WfJNZz4YtbqkcspY7C3TTA (privado até o Gustavo compartilhar). O Gustavo pediu: "não precisamos desenhar a tela por enquanto apenas registrar o plano".
- ⚠️ **Erro meu registrado** — nas primeiras respostas falei em cruzar com "a catraca e o EVO" como se o M4 já tivesse as passagens de catraca. Conferindo `src/lib/integrations/evoCheckins.ts`, o M4 hoje só puxa check-ins de **agregadores** (Wellhub/TotalPass, endpoint `/api/v1/management/aggregators/checkins/search`). Passagens de catraca de todos os alunos e grade de aulas estão como "A confirmar" no deck.
- ⚠️ **Pendências** — modelo de câmera que exporte contagem por área via API; unidade piloto; se a API do EVO expõe catraca geral e grade de aulas; meta/piso por unidade; qual campo de `legal_contratos` identifica professor de musculação; contrato de sincronização do Human (módulo ainda não existe no repo em 15/10/2026); separar professor de aluno (subtrair pelo ponto vs reconhecer uniforme).
