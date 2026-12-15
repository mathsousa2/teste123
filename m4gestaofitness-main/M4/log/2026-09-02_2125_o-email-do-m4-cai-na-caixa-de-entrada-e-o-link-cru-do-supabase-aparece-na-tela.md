---
data: 2026-09-02T21:25:00Z
titulo: O e-mail do M4 cai na caixa de entrada — e o teste revelou o link cru do Supabase no corpo
estado: MEDIÇÃO CONFERIDA, 1 pendência promovida
---

#### O teste e o resultado

- Convite criado pela tela real para **`medeirosmoreiragustavo+care@gmail.com`** (papel Técnico, Rio das Pedras), às 21:16:57Z. Alias `+` do próprio Gustavo: cai na caixa dele, e o app trata como e-mail novo.

```
sent_at        2026-09-02 21:16:58.673Z
resend_id      01a063fb-7343-7099-85ad-c53ab36ab418
status_entrega delivered
entrega_em     2026-09-02 21:17:00.984Z    ← 2,3 s
papéis criados 0
```

- ⭐ **Caiu na CAIXA DE ENTRADA.** Screenshot do Gmail dele: `#inbox/…`, remetente `M4 Care <care@m4gestaofitness.com.br>`, 6:17 PM, sem aviso de spam, sem aba Promoções. **O e-mail do M4 chega bem no Gmail** — a hipótese de reputação/spam do domínio está **descartada** para este caso.
- Gustavo: *"chegou, acho que o problema era o email dele"*. **Concordo, com uma ressalva**: um e-mail para a própria caixa, de um domínio com o qual ele já interage, é o cenário mais favorável possível. É evidência forte, não prova universal. ⚠️ E ela não explica sozinha por que o João não achou seis mensagens — só mostra que o M4 não está sendo mandado para spam por padrão.

- ⭐ **Segunda prova de brinde, e essa é definitiva**: o convite novo criou **zero papéis** e ficou em `sent`; "Membros ativos" continuou **8**. Antes de hoje esse mesmo clique teria criado um membro fantasma na lista. **O auto-aceite está morto em produção, verificado com e-mail inédito.**

#### 🔴 O achado que só apareceu porque abrimos o e-mail

- No corpo da mensagem, abaixo do botão "Criar meu acesso", o texto *"Se o botão não funcionar, copie e cole este link no navegador"* expõe **o `action_link` cru do Supabase**:

```
https://umwcyhvhtukgknhrvvee.supabase.co/auth/v1/verify?token=[redigido]…&type=invite&re…
```

- **Isso é exatamente a pendência 44** (`Documento_Bruto`, S313/S316/S317: *"o Care para de mandar o `action_link` cru"*), até hoje classificada como **prevenção**. ⚠️ **Ela deixou de ser prevenção**: o link está visível, em produção, em toda mensagem entregue hoje.
- **Dois defeitos no mesmo link:**
  1. `/auth/v1/verify` **morre no primeiro GET**. Qualquer varredura que busque a URL — antivírus corporativo, pré-visualização de link, scanner de segurança do provedor — **consome o token antes da pessoa clicar**, e o clique dela dá erro. Foi por isso que Finance e Legal ganharam o esquema `?c=<tipo>.<hash>` no domínio próprio.
  2. Um link para `*.supabase.co` dentro de um e-mail assinado por `m4gestaofitness.com.br` é **domínio que não bate** — sinal fraco de spam e, para quem recebe, cara de phishing.
- ⏳ **Promover a 44 na fila.** Ela agora é candidata a explicar "recebi mas não consegui entrar", que é diferente de "não recebi" — e nenhuma medição de hoje separa os dois casos no João.

#### Limpeza

- Convite de teste **cancelado** (`status='canceled'`, via SQL direto — ⚠️ **não virou migration, é dado, não esquema**).
- ⚠️ **Sobrou a conta fantasma** `medeirosmoreiragustavo+care@gmail.com` em `auth.users`, criada pelo `generateLink` do teste: sem papel, e-mail não confirmado, nunca logou. **Não apaguei** — remoção de linha em produção não se faz sem o Gustavo mandar. Inofensiva onde está.

#### Pendências vivas ao fim do dia

- ⏳ **Pendência 44 promovida** — link próprio no e-mail do Care, no lugar do `action_link` cru.
- ⏳ **`[e-mail redigido]`**: `Delivery Delayed` há 7h, e já está como Gerente geral ativo sem nunca ter confirmado e-mail (papel dado pelo auto-aceite antigo). Reconciliar.
- ⏳ **12 solicitações de acesso** na fila — agora "Criar convite" funciona de verdade.
- ⏳ Selo "Entregue" não aparecendo na lista mesmo com `delivered` no banco (achado de 16:50).
- ⏳ Webhook sem guarda de ordem: `email.sent` atrasado rebaixa um `delivered`.
