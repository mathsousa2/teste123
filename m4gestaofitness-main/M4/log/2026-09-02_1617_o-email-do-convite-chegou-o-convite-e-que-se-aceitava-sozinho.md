---
data: 2026-09-02T16:17:00Z
titulo: O e-mail do convite chegou — o que estava quebrado era o convite se aceitando sozinho
estado: APLICADO E CONFERIDO, falta publicar
---

- **O relato de entrada** — o Gustavo: *"m4 care nao esta chegando email para:"* + print do `‹e-mail de terceiro redigido›` (João Batista, Técnico, Rio das Pedras) já aparecendo na lista de membros, com o selo `SEM TELEFONE`.

- ⭐ **O e-mail chegou. Os três.** No painel do Resend (aberto no Chrome dele), três linhas **Delivered** para `‹e-mail de terceiro redigido›`, assunto *"Você foi convidado para o M4 Care — Rio das P…"*, disparadas 40, 43 e 44 minutos antes das 16:10 UTC. O Gmail aceitou os três. **O problema estava na caixa do João** (spam/promoções, três e-mails iguais em quatro minutos de domínio novo), não no app.

- ⚠️ **Erro meu registrado, e é o principal desta sessão.** Antes de olhar o Resend eu escrevi para o Gustavo, com todas as letras, que *"o que quebrou está do Resend pra frente"*. Estava certo por acaso e errado no que importa: eu tratei "não chegou" como fato medido quando era relato, e montei três parágrafos de diagnóstico em cima dele. **A medição que decidia a questão (o painel do Resend) custou quatro chamadas de navegador e veio depois de todo o resto.** A ordem certa era ela primeiro. O achado real da sessão — o auto-aceite — foi encontrado no banco por outro caminho, não por esse raciocínio.

#### 🔴 O defeito de verdade: o convite se aceita sozinho no ato da criação

- **Medido no banco**, para `‹e-mail de terceiro redigido›`:

```
care_invites   criado 15:22:18.702  →  status 'accepted' em 15:22:19.404   (0,7 s depois)
auth.users     criado 15:22:19.408  →  encrypted_password = ''  (vazio)
                                       email_confirmed_at = null
                                       last_sign_in_at    = null
care_user_roles: papel 'tecnico' em Rio das Pedras criado 15:22:19.404
```

- **Causa raiz**, confirmada função por função no banco: `sendInviteEmail` chama `generateLink({type:"invite"})` só para montar a URL, e **isso cria a conta em `auth.users`**. A partir daí a cadeia dispara sozinha: `on_auth_user_created` → `handle_new_user` → INSERT em `profiles` → trigger `care_finalize_invite` → `tg_care_finalize_invite()`, que casa por e-mail com convite `status='sent'`, **insere o papel em `care_user_roles` e marca o convite como `accepted`**. Ninguém clicou em nada.

- **Três consequências**: (1) a pessoa aparece como membro sem ter confirmado e-mail nem logado; (2) o botão **Reenviar** fica inutilizável, porque `resendCareInvite` exigia `status === 'sent'` e o convite já virou `'accepted'`; (3) o convite `'sent'` some, então o `care_accept_invites_for_user` do login real não tem o que casar.

- 🔴 **Não é caso isolado.** Mesmo carimbo em `[e-mail redigido]` (hoje 14:33) e `[e-mail redigido]` (10/08): aceito em menos de 1 segundo, `email_confirmed_at` null, `last_sign_in_at` null. Os convites de julho (Gabi 27/07, Ericlenio 22/07, Maurício 22/07) levaram minutos e as pessoas realmente entraram. **Desde 10/08 nenhum convite do Care foi aceito por um humano.**

#### O segundo defeito: o status `'sent'` mentia

- `care_mark_invite_sent` rodava **antes** de `sendInviteEmail`. Resend 4xx/5xx, `RESEND_API_KEY` ausente ou queda de rede deixavam o convite marcado "enviado" na tela sem nenhum e-mail ter saído. E o Care **não registrava envio em lugar nenhum**: sem `sent_at`, sem `resend_id`, sem erro. O Finance já fazia certo em `finance_emails`; o Care não usava esse caminho. **A única prova possível hoje foi abrir o painel do Resend na mão** — que é exatamente o custo que este defeito cobra.

- ⚠️ **Achado de brinde: "No webhooks yet" no Resend.** O `src/routes/api/public/resend-webhook.ts` existe, mas **nenhum webhook está cadastrado na conta**. É por isso que `status_entrega` está null em **todas** as linhas de `finance_emails` — inclusive nos envios do Finance de 11, 12 e 16/08 que constam como `enviado` com `resend_id`. **Ninguém sabe se algum e-mail do M4 está sendo entregue**; o de hoje só se soube porque olhei o painel. ⏳ Cadastrar o endpoint no Resend é passo de console, não de build — **não foi feito**.

- ⚠️ **`[e-mail redigido]` está `Delivery Delayed`** no Resend (convite de hoje 14:33). Esse, sim, não foi entregue. Caso separado, não tratado nesta sessão.

#### A build — `9711495e73ef9b907958236aa9f8d314dfdf7159`

- **Migration `drizzle/migrations/0018_care_invite_envio_registro.sql`** (virou migration, não foi SQL solto): `care_invites` ganha `sent_at`, `resend_id`, `send_error`, `status_entrega`, `entrega_em`, `entrega_motivo` + índice `care_invites_resend_id_idx` — mesmos nomes e mesma semântica do `finance_emails`, de propósito.

- **`tg_care_finalize_invite` ganhou guarda no topo**, com o corpo que concede o papel intacto. Pula quando as três forem verdadeiras: `email_confirmed_at IS NULL` **e** `last_sign_in_at IS NULL` **e** `coalesce(encrypted_password,'') = ''`. **A razão de serem três**: cadastro por e-mail+senha passa pela senha preenchida; Google passa pelo `email_confirmed_at` gravado no ato; só a conta fantasma do `generateLink` tem as três vazias. Quem pula não fica sem papel — `care_accept_invites_for_user` já roda no `beforeLoad` do `index.tsx` a cada login e casa por e-mail com convite `'sent'`.

- **`care_authorize_invite_only`** criada ao lado (a antiga `care_authorize_invite` gravava `status='sent'` junto com a autorização, o que impedia autorizar-depois-enviar). A antiga **não foi apagada**.

- **`src/lib/care/invite.functions.ts`**: `sendInviteEmail` **não lança mais em nenhum caminho** — devolve `{ok, resendId, error}` e grava na própria linha do convite (`sent_at`+`resend_id` no sucesso, `send_error` na falha). A `RESEND_API_KEY` passou a ser checada **antes** do `generateLink` (antes, chave ausente já tinha criado conta em `auth.users` e queimado token do Supabase à toa). O fallback magiclink voltou a passar `data: { care_invite_id }`, que se perdia. `createCareInvite` e `authorizeCareInvite` só marcam `'sent'` **se o e-mail saiu**; `resendCareInvite` aceita agora também `pending_auth` com `authorized_by` preenchido.

- **`src/components/care/CareIdentityHeader.tsx`**: selo por convite (`E-mail não saiu` / `Enviado` / `Entregue` / `Devolvido` / `Marcado como spam`), "· autorizado" no chip do pendente, Reenviar liberado nesse caso, e o toast do dialog "Novo convite" vira **erro** quando `email_ok: false`.

- **`src/routes/api/public/resend-webhook.ts`**: o mesmo evento passa a casar também em `care_invites` por `resend_id`. O caminho do `finance_emails` não mudou.

- **Conferência feita de fora, pelo MCP** (`list_edits` → `get_diff`), como manda o padrão. Arquivos tocados: a migration + `meta/0018_snapshot.json` + `_journal.json`, `CareIdentityHeader.tsx`, `invite.functions.ts`, `resend-webhook.ts` e `src/integrations/supabase/types.ts` (regeneração — não conta e não se reverte). **Nenhum vazamento para Finance, AppShell ou router. Nenhum arquivo de teste criado.**

- **Refeito à mão contra o banco, depois da build**: 6 colunas novas presentes · `tem_guarda = true` no `pg_get_functiondef` do trigger · `care_authorize_invite_only` e `care_is_admin_or_gg` existem · `care_invites` **23** e `care_user_roles` **8** (os mesmos de antes) · `max(created_at)` de `care_user_roles` = **15:22:19.404**, o papel do João — **a build não criou nem alterou nenhuma linha de dado**. Typecheck limpo e **806 testes** passando, nenhum teste precisou mudar.

- ⚠️ **O banco é compartilhado: a migration já está valendo em produção, o código não.** Desde 16:15 UTC a guarda do trigger está viva no mesmo banco que o site publicado usa. O estado intermediário é benigno e melhor que o anterior (convite criado agora **não** vira `accepted` sozinho e **não** concede papel; fica `'sent'` e o papel entra no login real), mas é um estado misto e precisa estar escrito.

- ⏳ **Nada publicado.** `deploy_project` não foi chamado — publicar é decisão do Gustavo. Também não abri o preview: **não conferi tela nenhuma**, nem o módulo que não era o assunto.

#### Estado do João, para fechar

- Conta existe (`39dbaa51-2535-41a6-8ceb-96e4a32ffa92`), senha vazia, e-mail não confirmado, nunca logou — **mas já tem o papel `tecnico` em Rio das Pedras** desde 15:22. Convite antigo `accepted`, convite novo (15:24) `sent`. **Nada foi apagado em produção**: cheguei a desenhar a limpeza da conta fantasma e ela deixou de ser necessária quando o Resend mostrou `Delivered`. Basta ele achar o e-mail mais recente no Gmail (Spam/Promoções); o link válido é o de 15:26.

#### A lição

- ⭐ **Relato de usuário sobre entrega de e-mail não é medição — e a medição existia a quatro cliques de distância.** "Não está chegando" tem pelo menos três significados (não saiu · saiu e voltou · saiu, chegou e a pessoa não achou), e só o painel do remetente separa os três. **Quando o app não registra o envio, o painel é a única fonte** — que é precisamente o buraco que esta build fechou.
