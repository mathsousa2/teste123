---
data: 2026-12-06 20:04 UTC
titulo: Aviso a quem é de fora vira modelo da Meta (m4_lembrete_convidado + _online, botões de URL); presencial 1h30 antes, online 30 min; marcas primevideo e semparar
estado: NÃO no main — ramo assessor-integracao (3 commits sobre 19038527) + preview avançado; modelos ainda não enviados à Meta
resumo: 2 modelos novos (16 na lista); fora da janela sai o modelo, se falhar cai no recado; texto diz a hora; presencial 90 min fixo; suíte do assessor 589 → 605
area: infra
tipo: registro
---

- **Problema:** o aviso de 30 min a quem é de fora (`textoDoLinkDaReuniao`) só saía como texto livre dentro da janela de 24 h; fora dela ia o `m4_recado`, sem os botões de rota. Quem confirmou dias antes ficava sem o aviso direito.
- **Decisão (Gustavo, aprovou o mockup «Convite com rota»):** dois modelos de utilidade, pt_BR:
  - `m4_lembrete_convidado` (presencial): «*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n*Local:* {{4}}\n\n_Toque abaixo para abrir o caminho._» com botões de URL «Abrir no Google Maps» (`https://www.google.com/maps/dir/?api=1&destination={{1}}`) e «Abrir no Waze» (`https://waze.com/ul?navigate=yes&q={{1}}`).
  - `m4_lembrete_convidado_online`: «*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n_É online: toque abaixo para entrar._» com o botão «Entrar na reunião» (`https://meet.google.com/{{1}}`).
  - São DOIS porque a Meta não deixa o número de botões variar num modelo. A URL tem base fixa e uma variável só, no fim: por isso o Waze leva `navigate=yes` antes do `q=`, e o online só serve para Meet (o domínio não pode ser variável). Zoom e outros seguem pelo recado.
  - O sufixo vai com `encodeURIComponent` (testado com acento, vírgula, «/», «&» e quebra de linha).
  - Os corpos terminam em texto fixo porque a Meta recusa corpo que termina com variável (o teste de modelos já vigiava isso). Foi um desvio do texto pedido, que terminava em «*Local:* {{3}}».
- **Mudança do Gustavo no meio da sessão:** primeiro presencial 1 h, depois a escolha 1h–2h por pessoa, e por fim **sem escolha: presencial 1h30 FIXO** (`ANTECEDENCIA_PRESENCIAL_MIN = 90`), online 30 min. A preferência configurável chegou a ser começada (coluna, migration 0171 em arquivo, tipos) e foi DESFEITA antes de qualquer commit. Não ficou migration nem coluna e nada foi aplicado no banco.
- **Texto diz a hora** («é hoje às 10h»), não «em 30 minutos»: continua certo se a rotina atrasar alguns minutos, e os dois modelos ficam iguais. O texto livre de alternativa segue a mesma regra.
- **Envio** (`viaDoAvisoAoExterno`, pura): dentro da janela vai texto livre com o botão «Entrar na reunião» ou com o pino do mapa (o pino só sai com a janela aberta). Fora da janela vai o modelo próprio se houver um que sirva, e senão o recado. Se o modelo falhar (ainda não aprovado, por exemplo), o servidor cai no `m4_recado`. Assim, «não aprovado» vira alternativa sem consultar a Meta a cada envio.
- **Agendamento:** a rotina olha o local (presencial = tem local) para a janela de 90 min. O link do Google é lido ANTES de reivindicar; se houver link, a reunião é online e o aviso espera os 30 min. Reunião marcada em cima da hora segue a regra de sempre: o aviso sai na próxima rodada, desde que antes do início, nunca depois. Com a hora no texto ele fica certo.
- **Pontas conhecidas:** se o Google não responder entre 90 e 30 min de uma reunião com local E Meet, sai o aviso presencial. Reunião entre 0h e 1h30 com o aviso na véspera diria «hoje».
- **Marcas (despesas.ts):** «prime video» e «amazon prime video» viram `primevideo` (antes `amazon`). «sem parar» e «semparar» viram `semparar`, categoria Transporte (o «semparar» junto entrou também nas palavras da categoria).
- **Testes:** suíte do assessor 589 → 600 (modelo + URL + escolha) → 605 (marcas), tsc limpo. Pasta limpa (`git archive c6624da8`, `bun install --frozen-lockfile`): tsc limpo, **167 arquivos, 2.429 testes**, todos passando.
- **Reversibilidade:** só código, em ramo. Voltar é reverter os 3 commits. Depois que o painel «Modelos na Meta» mandar os dois modelos, eles ficam na conta da Meta (dá para apagar lá).
- **Pendência:** publicar (Gustavo) e depois mandar para aprovação pelo painel. Ninguém mandou nada à Meta nesta sessão, e nenhuma mensagem real foi enviada.
