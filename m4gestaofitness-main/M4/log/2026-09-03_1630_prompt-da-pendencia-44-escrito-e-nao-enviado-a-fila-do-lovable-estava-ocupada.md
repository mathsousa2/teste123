---
data: 2026-09-03T16:30:00Z
titulo: Prompt da pendência 44 escrito e NÃO enviado — a fila do Lovable estava ocupada
estado: PROMPT PRONTO, nada implementado
---

- **O Gustavo escolheu atacar a pendência 44** (o e-mail do Care mandando o `action_link` cru do Supabase), promovida ontem depois que o link apareceu num e-mail real aberto no Gmail.

#### Levantamento antes de escrever (o esquema que já existe)

- ⚠️ **Correção de um endereço que o documento vinha repetindo errado**: o arquivo é **`src/lib/auth/conviteToken.ts`**, não `src/lib/shared/conviteToken.ts`. Teste em `src/lib/finance/__tests__/conviteToken.test.ts`.
- **O formato**: `?c=<tipo>.<hash>`, um parâmetro indivisível. `<tipo>` ∈ `invite | magiclink | recovery` (é o `type` do `verifyOtp`); `<hash>` é **`properties.hashed_token`** do `generateLink`, cru — **não** é o `action_link` nem o `email_otp`. `montarLinkConvite(origin, tokenHash, tipo, caminho)` monta; `lerCodigo`/`lerConviteDaUrl` leem, aceitando ainda o par legado `th`+`t`.
- **Finance**: `convidarParaFinance` em `src/lib/finance/users.functions.ts`, caminho `/finance/convite`. **Legal**: `gerarLinkDoConvite` em `src/lib/legal/acesso.functions.ts`, caminho `/legal/convite`; o cabeçalho do arquivo declara *"`properties.action_link` NÃO é usado em lugar nenhum deste arquivo"*.
- ⭐ **A regra que é o coração da 44**, em `src/routes/legal.convite.tsx`: *"A PÁGINA NÃO FAZ NADA AO CARREGAR: robô que abrir não gasta o convite"* — o `verifyOtp` só roda dentro do clique do botão. É isso que impede a prévia do WhatsApp e o antivírus de queimarem o token.
- **Como o Legal descobre o convite sem id na URL**: `public.legal_convite_aceitar()`, sem argumentos, `security definer` — resolve `auth.uid() → auth.users.email → legal_invites.email` com `status='pendente'`.
- ⭐ **O Care já tem o análogo**: `public.care_accept_invites_for_user(p_user_id, p_email)`, chamada pela server fn `acceptCareInvites` em `src/lib/care/access.functions.ts`. **Logo, a build da 44 não precisa de SQL nenhum** — era a dúvida que decidia o tamanho dela.

#### 🔴 A trava que entrou no prompt por causa de ontem

- Existem **seis links vivos** apontando para `/auth?care_invite=<uuid>`, entregues em 02/09 para `‹e-mail de terceiro redigido›`, com o convite ainda `sent`. **`src/routes/auth.tsx` não pode ser tocado nesta build** — se o caminho antigo sair, esses seis links morrem. Os dois caminhos convivem; a remoção do velho é outra build, depois.
- ⚠️ Isso contradiz a medição da S317, que dizia *"a ausência de link vivo permite migração limpa, sem compatibilidade com formato antigo"*. **Era verdade em 01/09 e deixou de ser em 02/09** — os envios de ontem criaram os links que não existiam. **Registro a contradição em vez de escolher**: a S317 não estava errada, envelheceu.

#### Por que NÃO foi enviado

- A chamada `send_message` estourou 60 s. **Diferente da build de ontem, desta vez a mensagem não chegou** — conferido na fila com `list_messages`: nenhuma mensagem do projeto contém o texto do prompt.
- ⭐ **O agente do Lovable está ocupado com outra frente**: mensagem de usuário às **16:24:15Z de 03/09**, *"O gabarito deixa de morar dentro do prompt do leitor e vira dado"*, ainda sem resposta do agente. E hoje já rodaram duas builds que esta sessão não conhecia: `edt-38b1d893` **"Trocou ACL da função anon"** (15:59:07Z) e `edt-f78ed74f` **"Revokeou anon de 2 funções SQL"** (16:16:59Z).
- ⚠️ **O levantamento acima pode ter envelhecido em um ponto**: `getCareInviteInfo` do Care é server fn **pública, sem `requireSupabaseAuth`**, e as duas builds de hoje mexeram em ACL de `anon` em funções SQL. **Não conferi se o convite do Care foi alvo.** Reconferir antes de enviar o prompt.
- **Decisão do Gustavo**: *"Só me mostre o prompt"* — nada enfileirado. O texto foi entregue como arquivo (`prompt_44_link_proprio_convite_care.md`) para ele colar quando a fila estiver livre.

#### O que o prompt pede, em uma linha cada

- `src/lib/care/invite.functions.ts`: `sendInviteEmail` troca `action_link` por `hashed_token` + `montarLinkConvite(..., "/care/convite")`; `redirectTo` vira `${origin}/care/convite`; nova server fn `getCareConviteInfo` (com auth) lendo o convite pelo e-mail da sessão.
- `src/routes/care.convite.tsx` **novo**, espelhando o Legal, com `verifyOtp` só no clique e `acceptCareInvites()` depois.
- **Zero migração, zero dado alterado, `auth.tsx` intocado**, aceite com `grep` provando que `action_link` e `supabase.co` sumiram do caminho do e-mail.
- **Pergunta deixada para o agente responder, não consertar**: se `${origin}/care/convite` precisa entrar na lista de redirect URLs permitidas do Supabase, ou se a configuração usa curinga.
