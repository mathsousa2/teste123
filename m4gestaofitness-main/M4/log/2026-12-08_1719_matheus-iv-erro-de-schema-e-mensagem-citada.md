---
data: 2026-12-08 17:19 UTC
titulo: Queda da IA por schema (enum com nulo) corrigida; Matheus IV passa a entender a mensagem respondida
estado: NO AR — main 29b327bb (correção) e 98e3d1cf (mensagem citada)
resumo: 14:09 a API recusou tools.19 («Enum value 'eu_vou' does not match declared type ['string','null']») e toda mensagem via IA falhava; deslocamento/modo para anyOf; context.id do webhook vira «[Respondendo à mensagem: «…»]» para a IA; suíte 2.487
area: assessor
tipo: registro
---

- **Queda**: o Gustavo respondeu «desmarque» (citando o aviso «Brendon ainda não confirmou») às 14:09 e recebeu «Tive um problema técnico». Log da Vercel: 400 da API, `tools.19.custom: Invalid schema: Enum value 'eu_vou' does not match declared type ['string', 'null']`. Só 1 ocorrência em 3 dias — a API passou a recusar o formato; o campo não mudava desde 07/12. Enquanto durou, **toda** mensagem que passa pela IA falhava (botões e rotinas não).
- **Correção (29b327bb)**: `deslocamento` (propor_reuniao_externa) e `modo` (mudar prazo) para `anyOf [{string, enum}, {null}]` — mesmo número de uniões (limite 16). Teste novo barra `enum` junto de `type` em lista. Não testado contra a API real (sem chave): confirmar com uma mensagem.
- **Mensagem citada (98e3d1cf)**: o Gustavo perguntou se o Matheus reconhece a mensagem respondida — não reconhecia (ignorava `context.id`). Agora `extrairMensagens` lê `respondeA`; `mensagemCitada` busca o texto em `assessor_mensagens` pelo wamid (todas as saídas guardam: 8/8 nas últimas 24 h); a IA recebe «[Respondendo à mensagem: «…»]» antes do pedido; regra no prompt. Sem citação ou sem achar: igual a antes.
- Vercel MCP: `get_runtime_logs` deu 404 «Project not found»; logs lidos pelo Chrome (vercel.com/…/logs).
