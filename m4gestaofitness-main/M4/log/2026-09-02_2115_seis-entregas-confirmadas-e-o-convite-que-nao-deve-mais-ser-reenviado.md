---
data: 2026-09-02T21:15:00Z
titulo: Seis entregas confirmadas para o mesmo endereço — o defeito não está mais no M4
estado: MEDIÇÃO, nada implementado
---

- **O Gustavo reenviou o convite mais duas vezes** (21:08 e 21:09 UTC) achando que não tinha chegado. Medição no banco e no painel do Resend:

```
sent_at        2026-09-02 21:09:10.330Z
resend_id      01a063f4-4dce-754e-849a-973aa8460ec1
status_entrega delivered
entrega_em     2026-09-02 21:09:13.363Z    ← 3,0 s depois
send_error     null
```

- **No painel do Resend são SEIS linhas `Delivered` para `‹e-mail de terceiro redigido›`**, todas com o assunto *"Você foi convidado para o M4 Care — Rio das Pedras"*: 1min, 2min, 5h, 6h, 6h e 6h atrás (medido às 21:10Z). **Zero bounce, zero complained, zero delayed.**

- ⭐ **O laço novo funcionou pela segunda vez e agora sem nenhuma dúvida de cache**: `sent_at`, `resend_id` e `status_entrega='delivered'` gravados sozinhos, 3 segundos entre envio e confirmação. O conserto publicado hoje **está funcionando em produção**.

- ⭐ **`Delivered` do Gmail prova que a caixa existe e aceitou** — o Gmail recusa endereço inexistente ainda no SMTP, o que viraria `bounced`. Então das duas uma: **ou está na pasta de spam/promoções do João, ou `‹e-mail de terceiro redigido›` não é a caixa que ele lê.** As seis entregas não distinguem os dois casos; só o João distingue.

- 🔴 **Parar de reenviar.** Seis mensagens idênticas para o mesmo destinatário em seis horas, vindas de um domínio de envio novo, é exatamente o comportamento que constrói reputação de spam — e o remetente é o mesmo `care@m4gestaofitness.com.br` que serve Finance e Legal. **O próximo reenvio piora a chance de entrega de todo o M4, não só deste convite.**

- **Caminho que não depende de e-mail nenhum, e é o que deve ser usado**: o João **já tem o papel `tecnico` em Rio das Pedras** desde 15:22 e já tem conta em `auth.users`. Basta ele abrir `m4gestaofitness.com.br/care/login` e usar **"Continuar com Google"** com o próprio Gmail. ⚠️ Não testado: a conta existente está com e-mail não confirmado e senha vazia, e não sei como o Supabase trata o vínculo da identidade Google nesse estado. **É teste de 30 segundos e não custa nada** — se falhar, aí sim mexemos na conta.

- **Se for spam mesmo**, a busca que acha: `in:anywhere from:care@m4gestaofitness.com.br` no Gmail dele.

- ⏳ Segue aberto: confirmar com o João **qual endereço ele realmente lê**. E o `[e-mail redigido]` continua `Delivery Delayed` há 7 horas — esse é o caso em que o e-mail de fato não chegou.
