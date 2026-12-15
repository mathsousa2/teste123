---
data: 2026-12-07 04:31 UTC
titulo: Reunião com alguém de fora passo a passo (online/presencial → lugar → quem vai até quem), rota só para quem se desloca, e «Como chegar» sempre com botões (Maps e Waze)
estado: NO AR — main c7ccf577 (sobre 5369ba32, 58138dd7, cf4a0ca7); 0171 aplicada; 8 modelos novos na Meta «Em análise» (Utilidade)
resumo: fluxo de reunião externa por botões; rota vai a quem se desloca; «Hora de sair» ao dono e nos compromissos com lugar; link curto; vazio v3; deploy Blocked por autor fora do time; suíte 2.429→2.470
area: assessor
tipo: registro
---

- **Buraco achado pelo Gustavo**: reunião no escritório do convidado mandava a ele «como chegar». Decisão (mockups «onde» e «Como chegar com botões», artefatos BZsiL3ZpFCzTqsirUjrBy3 e o anterior):
  - ao marcar com alguém de fora, o sistema pergunta com botões só o que a mensagem não disse: **online ou presencial → qual lugar (texto ou 📎; «Qual destes?» se ambíguo) → quem vai até quem** (Eu vou até ele / Ele vem até mim / Nos encontramos lá);
  - «no escritório dele» sem endereço → [Te mando o endereço] [Pergunte a ele]; com «Pergunte a ele», depois do «Confirmo» o Matheus IV pede o endereço ao convidado (📎 ou texto com número, 8–300 caracteres) e ele vira o local do evento e do compromisso;
  - **nada fica guardado** (nem endereço do contato): «por enquanto deixe as caixas de seleção»;
  - o resumo antes do «sim» lista as mensagens que vão sair para cada um.
- **Regra da rota: vai a quem se desloca.** dono_vai → convidado recebe lembrete SEM rota 1 h antes (`m4_lembrete_convidado_visita`), dono recebe «Hora de sair» com Maps/Waze 1h30 antes (`m4_lembrete_rota`); convidado_vem → como era; encontro → os dois. Convite antigo (sem `deslocamento`) segue como era.
- **0171** (aplicada pelo MCP): `assessor_convites.deslocamento` (check dono_vai/convidado_vem/encontro) e `aguarda_endereco boolean default false`. Aditiva; reversível (o código antigo ignora as colunas).
- **«Como chegar» com botões** (o Gustavo: «nos mockups eram pelo menos»): ERRO MEU — dentro das 24 h a rota saía como link escrito (enorme, com o nome do lugar do Google). Mensagem comum do WhatsApp só aceita UM botão de link; dois só em modelo. Agora:
  - ao marcar com lugar: «Pronto, marquei» sem link + modelo `m4_como_chegar` (botões Maps/Waze); sem ele aprovado: link curto + pino;
  - lembrete do convidado e «Hora de sair»: o modelo com botões vai também dentro da janela; reserva = texto com link curto + pino;
  - **novo**: compromisso marcado pelo Matheus IV com lugar (sem convite de fora, sem Meet) → «Hora de sair» 1h30 antes, `m4_hora_de_sair`;
  - lembrete de 30 min: local + pino, sem link escrito;
  - link curto: só o endereço (depois do « — »), vírgula sem codificar — de ~20 linhas para ~3.
- **Resumo de dia vazio v3** (a Meta pôs 3 dos `_v2_vazio` como Marketing): `m4_resumo_v3_vazio`, `_1/_2/_3`, fecho «Você recebe este resumo no horário que configurou na sua conta.».
- **Modelos enviados à Meta (8, todos «Em análise», Utilidade)**: `m4_lembrete_convidado_visita`, `m4_lembrete_rota`, `m4_resumo_v3_vazio` ×4, `m4_como_chegar`, `m4_hora_de_sair`. Lista oficial: 37 (20 antigos + 17 Utilidade).
- **ERRO MEU — deploy Blocked**: os commits 5369ba32 e 58138dd7 saíram com autor `Gustavo Medeiros <noreply@m4gestaofitness.com.br>`; a Vercel bloqueia autor que não reconhece. Corrigido com commit vazio cf4a0ca7 com o autor de sempre (`Claude <noreply@anthropic.com>`), avanço sem reescrever. ⭐ Sempre commitar com essa identidade.
- **Suíte**: 2.429 → 2.470 (168 arquivos), no worktree; build do 58138dd7 conferido em pasta limpa (`git archive` + `bun install --frozen-lockfile` + `vite build`).
- **Desvios conscientes**: endereço digitado pelo dono na etapa «lugar» passa pela IA (que rechama a ferramenta); «Hora de sair» é 1h30 fixo, sem trânsito; «Hora de sair» próprio só para compromissos que o Matheus IV marcou (não para eventos do Google/iPhone).
- **Pendente (fluxos correlatos sugeridos)**: remarcar/cancelar reunião de fora (perguntar de novo quem vai, avisar lugar novo); reunião com gente do M4 (propor_compromisso) na regra de rota; eventos do Google/iPhone com endereço sem «Hora de sair».
