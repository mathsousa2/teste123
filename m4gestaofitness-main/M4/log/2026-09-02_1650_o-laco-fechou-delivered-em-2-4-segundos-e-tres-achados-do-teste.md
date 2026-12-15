---
data: 2026-09-02T16:50:00Z
titulo: O laço fechou — delivered em 2,4 segundos — e três achados que só o teste real produziu
estado: CONFERIDO EM PRODUÇÃO, com 3 pendências novas
---

- **Continuação** de `2026-09-02_1627_publicado-o-conserto-do-convite-e-o-webhook-de-entrega-enfim-existe.md`. O Gustavo colou o `RESEND_WEBHOOK_SECRET` em Lovable Cloud → Secrets ("PRONTO", 16:44) e escolheu **republicar por garantia** + **reenviar o convite do João** como teste do laço.

- **Republicado** às 16:35:50Z, mesmo commit `9711495e`. ⚠️ Não dá para distinguir se o segredo já valia sem esse republish — as duas coisas aconteceram antes do teste. **Fica sem resposta**, e o custo de descobrir não compensa.

#### ⭐ O laço fechou, medido

- Reenvio disparado pela tela real (`Usuários e convites` → `Convites pendentes` → **Reenviar**), com o Gustavo logado como Administrador em Rio das Pedras. Toast verde **"Convite reenviado"**.

```
sent_at        2026-09-02 16:38:42.778Z
resend_id      7587b416-7b35-4bc2-a3b1-1df84a068ec9
status_entrega delivered
entrega_em     2026-09-02 16:38:45.162Z     ← 2,384 s depois do envio
send_error     null
```

- **Isso prova a cadeia inteira de uma vez**: `sendInviteEmail` gravando `sent_at`+`resend_id` → Resend aceitando → webhook chegando ao endpoint em produção → **assinatura Svix conferida** (senão a rota devolveria 401) → `RESEND_WEBHOOK_SECRET` presente no ambiente (senão 503) → `.eq("resend_id", …)` casando em `care_invites`. Nenhuma dessas pernas existia às 15h de hoje.

- **A tela também respondeu**: o selo **ENVIADO** apareceu ao lado de PENDENTE assim que o reenvio voltou — ele não existia antes, porque o convite fora enviado antes da build que grava `sent_at`. ⭐ **A ausência do selo nos convites velhos é a prova visual de que o registro é novo.**

#### ⚠️ Achado 1 — o selo "Entregue" não apareceu, mesmo com `delivered` no banco

- Depois do webhook gravar, recarreguei a página (inclusive `Cmd+Shift+R`) e reabri o modal **três vezes**: o convite continua mostrando **ENVIADO**, nunca **Entregue**. O banco, consultado no mesmo minuto, diz `status_entrega = 'delivered'`.
- A cascata do `InviteEnvioBadge` põe `delivered` **acima** de `sent_at`, então o cliente está recebendo `status_entrega` null. **Hipótese não confirmada:** a lista `["care","invites"]` foi buscada às 16:38:42 — 2,4 s **antes** do webhook gravar — e alguma camada de cache está servindo aquela resposta. ⚠️ **É hipótese, não medição.** Não abri o corpo da resposta na rede para confirmar.
- **Impacto real é baixo** (o dado está certo no banco, o selo é cosmético), mas **o objetivo do módulo era justamente parar de mentir na tela** — então isso é dívida, não detalhe. ⏳ Fica aberto.

#### ⚠️ Achado 2 — o webhook não tem guarda de ordem

- A rota grava `status_entrega = estado` **para todo evento**, inclusive `email.sent`. Se o `email.sent` chegar **depois** do `email.delivered` (a ordem não é garantida), ele **rebaixa** um `delivered` para `sent`. Hoje não aconteceu — mas é questão de tempo. ⏳ Falta uma precedência (`bounced`/`complained` > `delivered` > `delivery_delayed` > `sent`), ou ignorar evento mais antigo que `entrega_em`.

#### 🔴 Achado 3 — o `Cmd+Shift+R` logo depois de publicar travou o app no splash

- Depois do republish, um hard reload deixou o Care **parado no CareSplash por ~35 segundos**. Console:
  `TypeError: Failed to fetch dynamically imported module: https://m4gestaofitness.com.br/assets/index-CPsqZEzG.js`
- É o chunk com hash antigo: o HTML em cache pediu um arquivo que o deploy novo já tinha substituído. **O carregamento seguinte recuperou sozinho**, sem limpar nada.
- ⚠️ **Consequência operacional**: quem estiver com o app aberto na hora de um `deploy_project` pode ver a tela travada e precisa **recarregar duas vezes**. Vale avisar a equipe antes de publicar em horário de uso. ⏳ Um `vite-plugin-pwa`/`registerSW` com recarga automática em erro de chunk resolveria — não desenhado.

#### De passagem, o que a tela mostrou

- **12 solicitações de acesso pendentes** no modal (a home mostra 6): Alan Riuli, Gilmar Lima, Dominic Nunes, Wanderson Costa, Rafael Peracchy, Lucilene M.M, Joao Pedro Machado, Marcos Aparecido e outras. ⏳ **Com o convite consertado, criar esses convites agora funciona de verdade** — antes, cada "Criar convite" produzia um membro fantasma. **É a fila que deve ser atacada em seguida.**
- **8 membros ativos**, entre eles `qa.tecnico@m4gestaofitness.com.br` ("QA Tecnico (teste)") e `[e-mail redigido]` — este último é o do `Delivery Delayed` de 14:33, e ⚠️ **já está como membro ativo Gerente geral sem nunca ter confirmado e-mail**, exatamente o efeito do auto-aceite que a build de hoje matou. ⏳ Reconciliar: o papel dele foi concedido por engano da máquina, não por aceite.

#### Método

- ⚠️ **Deixei a aba do Care aberta** no Chrome do Gustavo, no `/care/equipamentos`, com sessão dele. Nada foi alterado além do reenvio autorizado.
- **O reenvio mandou um 4º e-mail para `‹e-mail de terceiro redigido›`** — autorizado pelo Gustavo antes do clique. Serve de teste **e** de link novo para o João.
