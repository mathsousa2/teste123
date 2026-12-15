---
data: 2026-12-08 17:41 UTC
titulo: Confirmação sem a frase da IA que repete o pedido de «sim»
estado: NO AR — main dd151a24, deploy Ready
resumo: teste real às 14:23 confirmou a correção do schema e a mensagem citada (cancelou a Reunião com Brendon); frase da IA que fala de sim/confirmar/confira/aguardando sai da confirmação; mockup JAEspmphKTm744aAtojYuq
area: assessor
tipo: registro
---

- **Teste real (14:23)**: o Gustavo respondeu «Desmarcar» citando o aviso do Brendon → proposta de cancelar *Reunião com Brendon, quarta 09/12, 14h–15h* → «Sim» → cancelada. Confirma 29b327bb (schema) e 98e3d1cf (mensagem citada). Brendon não foi avisado: nunca abriu o link (sem contato), então só sai da agenda — esperado.
- **Ajuste** (mockup JAEspmphKTm744aAtojYuq, «aprovado pode publicar direto»): `fraseQueAcrescenta` em nucleo.ts tira o texto da IA antes do resumo quando fala de sim/confirm…/confira/aguard…; o cabeçalho volta com o nome. Resumo, pergunta e botões iguais. Vale para todas as confirmações. O prompt já pedia isso (regra «não repita os detalhes nem peça confirmação»), mas a IA nem sempre segue.
- Suíte 2.487.
