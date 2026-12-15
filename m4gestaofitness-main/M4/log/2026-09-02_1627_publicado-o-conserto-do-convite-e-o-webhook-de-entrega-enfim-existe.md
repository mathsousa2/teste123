---
data: 2026-09-02T16:27:00Z
titulo: Publicado o conserto do convite, e o webhook de entrega enfim existe — falta o segredo
estado: NO AR, commit 9711495e — webhook criado, pendente o RESEND_WEBHOOK_SECRET
---

- **Continuação direta** do registro `2026-09-02_1617_o-email-do-convite-chegou-o-convite-e-que-se-aceitava-sozinho.md`. O Gustavo escolheu duas das três frentes abertas lá: **publicar** e **cadastrar o webhook**. A terceira (`[e-mail redigido]` em `Delivery Delayed`) ele deixou de fora — ⏳ segue aberta.

#### Publicado

- **`deploy_project` executado.** `is_published: true`, `latest_commit_sha: 9711495e73ef9b907958236aa9f8d314dfdf7159`, `updated_at 16:23:53Z`. O estado misto de 8 minutos (migration valendo em produção com código antigo no ar) **acabou** — agora banco e código estão no mesmo commit.
- ⚠️ **Não conferi tela nenhuma depois de publicar.** Não abri o preview, não recarreguei forçado, não abri o módulo que não era o assunto. Os passos 3 e 4 da conferência do `PADRAO`/`m4-prompt-e-conferencia` **não foram feitos** — ficam com o Gustavo, com `Cmd+Shift+R`.

#### O webhook de entrega — criado, e a razão de ele nunca ter existido

- **Criado em `resend.com/webhooks`**, id `524c6dfe-1246-430c-b23e-0710068fed48`, status **Enabled**, criado 16:26Z.
- **Endpoint:** `https://m4gestaofitness.com.br/api/public/resend-webhook` (domínio próprio, não o `.lovable.app`).
- **Cinco eventos**, exatamente os do `Set EVENTOS` da rota: `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`. Nenhum a mais — `email.opened` e `email.clicked` ficaram de fora de propósito, a rota os ignoraria.
- ⭐ **A rota estava escrita e correta desde sempre; o que faltava era o cadastro na conta do Resend.** É por isso que `status_entrega` estava null em **todas** as linhas de `finance_emails`, inclusive nos envios de 11, 12 e 16/08 que constam como `enviado` com `resend_id` gravado. O código do M4 nunca esteve errado nesse ponto — **ninguém apontava para ele**.

- ⚠️ **PENDENTE, e o webhook não funciona sem isso:** a rota exige `process.env["RESEND_WEBHOOK_SECRET"]` e, sem a variável, responde **503** e recusa tudo (`"nunca aceita sem verificar"` — a verificação Svix é HMAC-SHA256 de `${id}.${timestamp}.${body}`, com tolerância de 5 minutos). O *signing secret* (`whsec_…`) só nasce quando o webhook é criado, então a ordem é: criar → copiar → colar em **Lovable Cloud → Secrets** como `RESEND_WEBHOOK_SECRET`. **Deixei a tela do segredo aberta no Chrome do Gustavo; não copiei a chave para o chat nem para lugar nenhum.** Até ele colar, o Resend recebe 503 e reentrega depois — sem perda de evento.

#### Decisão de método registrada

- **Não pedi ao agente do Lovable para cadastrar o webhook nem para gravar o segredo.** Cadastro em painel de terceiro e segredo de assinatura são passo de console, feitos com o Gustavo olhando — não entram em prompt de build. O que entrou na build foi só o que é código: o casamento do evento com `care_invites` por `resend_id`.

#### Como saber que funcionou

- O primeiro convite ou e-mail do Finance enviado depois de o segredo estar no ar deve produzir linha em `care_invites.status_entrega` / `finance_emails.status_entrega`. **Conferência de uma consulta:** `select email, status, sent_at, resend_id, status_entrega, entrega_em from care_invites order by created_at desc limit 5;` — hoje `sent_at` e `resend_id` estão null nos convites do João porque foram enviados **antes** da build que passou a registrá-los. ⚠️ Convite antigo não ganha carimbo retroativo.
