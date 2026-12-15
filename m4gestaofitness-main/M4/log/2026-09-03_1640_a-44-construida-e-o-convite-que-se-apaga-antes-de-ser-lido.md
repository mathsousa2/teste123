---
data: 2026-09-03T16:40:00Z
titulo: A 44 construída — e o convite que se apaga antes de ser lido
estado: CONSTRUÍDO, NÃO PUBLICADO — 2 defeitos achados na conferência
---

- **O Gustavo colou o prompt da 44 por conta própria** assim que a fila do Lovable liberou. Commit **`54b81e11fda8d5a16a215b8f2c19518dacc3f263`**, edição `edt-dc9ed680`, 03/09 16:32:59Z. A build do gabarito (`edt-2a1737a0`) tinha terminado às 16:28:28Z.

#### Conferência de escopo — feita de fora, pelo `get_diff`

- Arquivos tocados: `src/lib/care/invite.functions.ts`, `src/routes/care.convite.tsx` (novo) e **`src/routeTree.gen.ts`**. Este último não estava na tabela de escopo, mas é **regeneração do TanStack Router** ao aparecer uma rota nova — mesma categoria do `types.ts`: mecânico, não se reverte.
- ⭐ **`src/routes/auth.tsx` NÃO foi tocado.** Era a trava mais importante do prompt: os seis links entregues em 02/09 para `‹e-mail de terceiro redigido›` apontam para `/auth?care_invite=` e morreriam se aquele caminho saísse. Segurou.
- **Zero migração**, nenhum arquivo de teste criado, nada do Finance ou do Legal.

#### O que ficou certo

- `sendInviteEmail`: `redirectTo` = `${origin}/care/convite`; os dois ramos (`invite` e fallback `magiclink`) pegam `properties.hashed_token` e montam `montarLinkConvite(origin, th, tipo, "/care/convite")`; token ausente cai em `gravarFalha(...)` sem lançar. **`action_link` não sobrou no arquivo.**
- `care.convite.tsx`: `verifyOtp` **só dentro** do `entrarPeloLink`, com o comentário *"A PÁGINA NÃO FAZ NADA AO CARREGAR: robô que abrir não gasta o convite"*. `replaceState` limpando o token da barra. `acceptCareInvites()` como única fonte do papel.
- **Reusou** `InviteAccept` e `Shell` de `@/components/app/InviteAccept` em vez de forkar o do Legal — era a condição do prompt.
- **Medido no banco**: a tabela que o `exibicaoDoConvite` consulta é `care_units`, e é a certa — o id de Rio das Pedras (`374810a6-…`) está em `care_units` (3 linhas) e **não** em `units` (3 linhas, outro conjunto).

#### 🔴 Defeito 1 — a tela de confirmação vai aparecer em branco

Ordem dentro do `entrarPeloLink`:

```ts
const res = await acceptCareInvites();      // care_accept_invites_for_user → status vira 'accepted'
if (!res || res.accepted === 0) { ...semConvite... }
const dados = await getCareConviteInfo();   // filtra status = 'sent' → não acha mais nada
if (dados && dados.valid) { ...info... } else {
  setInfo({ email: "", display_name: "", inviter_name: null, roleLabel: "", chips: [] });
}
```

- **A primeira chamada apaga o rastro da segunda.** A pessoa entra e ganha o papel normalmente, mas a tela que deveria dizer *"você agora é Técnico em Rio das Pedras, convidado por Gustavo"* mostra nome, papel e unidade **vazios**.
- ⭐ **Por que o Legal não tem isso**: `legal_convite_aceitar()` **devolve** os dados do convite na mesma chamada. Aqui são duas chamadas independentes, e a de escrita roda antes da de leitura.
- **Conserto**: inverter a ordem — `getCareConviteInfo()` primeiro (convite ainda `sent`), guardar o resultado, `acceptCareInvites()` depois.
- ⚠️ **Passa no typecheck e nos 806 testes sem reclamar** — é defeito de sequência, não de tipo.

#### ⚠️ Defeito 2 — `.ilike` com e-mail transforma `_` em coringa

```ts
.ilike("email", email).eq("status", "sent").order("created_at", { ascending: false }).limit(1)
```

- No `LIKE` do Postgres, `_` casa qualquer caractere e `%` casa qualquer sequência. **`‹e-mail de terceiro redigido›` casa também com `‹e-mail de terceiro redigido›`.** Com `limit 1` por data, dá para exibir o convite de OUTRA pessoa na tela de confirmação.
- Baixa probabilidade, real, e barato de corrigir (escapar `%` e `_`, ou comparar em minúsculas com `.eq`). **Só exibição** — o papel quem concede é o `care_accept_invites_for_user`, que compara com `lower(email) = lower(p_email)` e não tem esse problema.

#### Não conferido / pendente

- ⏳ **Não publicado.** Produção segue no fluxo antigo, mandando o `action_link` cru. Não há pressa: o defeito 1 deve ser consertado antes.
- ⚠️ **Não vi o relatório de aceite do agente** (build, testes, e a pergunta sobre a lista de redirect URLs do Supabase) — a conferência acima foi feita só sobre o diff. **Antes de publicar, confirmar se `https://m4gestaofitness.com.br/care/convite` precisa entrar nas redirect URLs permitidas**; se o `generateLink` recusar o `redirectTo`, o envio falha e o convite fica com `send_error`.
- ⏳ **Nenhuma tela conferida.** Não abri `/care/convite` no preview.
- ⏳ Continuam abertas as pendências de ontem: reconciliar o `[e-mail redigido]`, as 12 solicitações de acesso, o selo "Entregue" que não aparece, e a guarda de ordem no webhook do Resend.
