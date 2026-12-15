---
tipo: referencia
area: banco
---

# O worker está em produção (21/08/2026, 22h18)

> Fecha o arco que começou às 8h da manhã com "não está muito intuitivo" e terminou
> com o extrato do Santander entrando sozinho no M4 Finance.

---

## O que aconteceu às 22h17

```
22:17:22  ok  janela 15→22/08  1 página  77 novas    0 repetidas
22:18:55  ok  janela 15→22/08  1 página   0 novas   77 repetidas
```

A segunda linha é a que vale: mesma janela, mesmos dados, **zero gravados**. O
`hash_dedupe` provado em produção com dado real, não em teste construído por mim.

77 lançamentos de 17 a 21/08 dentro do M4. Entradas R$ 342.350,28, saídas
R$ 334.970,24.

**O certificado se declarou sozinho:** 21/11/2026, 92 dias. Lido do handshake mTLS
via `socket.getCertificate()`, gravado por `banco_worker_certificado`. Ironia do
dia: é exatamente a data que eu tinha inventado de manhã e apaguei à noite por não
ter fonte. Apagar continuou sendo certo — número sem procedência não vira alerta,
mesmo quando acerta. A diferença é que agora ele se atualiza sozinho todo dia.

---

## A configuração final

| | |
|---|---|
| Onde | Fly.io, `m4-worker-banco`, região `gru` (São Paulo) |
| Máquina | shared-cpu-1x, 256MB, sempre ligada, ~US$ 2/mês |
| Agendamento | `agenda.js` dentro do container, 06:10 America/Sao_Paulo |
| Janela | 7 dias, sobreposta de propósito |
| Conexão ao banco | **direta**, `db.umwcyhvhtukgknhrvvee.supabase.co:5432`, IPv6 |
| Segredos | cofre da Fly, cinco; o `.pfx` entra como base64 e nunca toca o disco |

**A conexão direta substituiu o pooler** e foi uma decisão melhor do que eu tinha
planejado: o hostname deriva do project ref (não precisa do dashboard, ao qual o
Gustavo não tem acesso — o projeto é gerenciado pelo Lovable), e o usuário é
`worker_banco` puro, sem o sufixo `.projectref` do Supavisor. Isso **eliminou a
incerteza do `session_user`** que eu tinha registrado como risco em aberto.

---

## Os quatro erros do deploy, todos meus

1. **`USER node` com arquivos 600.** Os arquivos chegaram na máquina do Gustavo
   com modo 600 (é como o bridge grava), o `COPY` do Docker preserva o modo, e o
   usuário `node` não conseguia ler o próprio script. `EACCES` em loop de reinício.
   Escrevi um Dockerfile que troca de usuário e nunca testei se o usuário novo
   conseguia ler. **Conserto:** `chmod`/`chown` antes do `USER`, mais um
   `RUN node --check` rodando já como `node` — se quebrar de novo, o build falha
   em vez de a máquina entrar em loop silencioso.
2. **Comandos colados em bloco.** Mandei `read -s ...` e `fly secrets set ...`
   juntos; o `read` engoliu a segunda linha como se fosse a senha. Mesma família
   do `fly logs`, que engoliu comandos três vezes porque fica escutando para
   sempre. **Regra:** um comando por vez quando há entrada interativa.
3. **Li errado o log.** Afirmei que a conexão com o Postgres tinha funcionado
   porque vi `postgres: 1 conta(s) ativa(s)` atrás da janela dele — era o texto da
   minha própria mensagem no chat de trás. Nada tinha rodado.
4. **Ritmo.** Despejei comando atrás de comando até ele pedir "calma". Ele estava
   certo.

---

## O que fica em aberto

**Uma coincidência para conferir.** O líquido desta janela (17–21/08) deu
**R$ 7.380,04**. O ensaio de mais cedo, na janela 01–21/08 com 269 lançamentos,
deu **exatamente o mesmo número**. Isso implica que 01–16/08 fechou em zero ao
centavo. Pode ser real — a conta varre tudo para o CONTAMAX diariamente — mas
coincidência ao centavo não se aceita sem verificar. **A carga histórica de agosto
resolve.**

**Falha de projeto:** se a conexão com o Postgres falha, não sobra rastro em lugar
nenhum além do log da máquina, porque o registro de execução só nasce depois da
conexão. Foi o que fez as duas horas finais serem cegas. Precisa de um registro que
não dependa do banco.

**Mensagem de erro vai para a tela.** O `erro` de `banco_sync_execucoes` é
renderizado no painel de admin, e o worker joga trecho da resposta HTTP dentro
dele. Se um dia o banco devolver dado no corpo de um erro, extrato vaza por ali.
Sanitizar.

**Herdados:** carga histórica de julho e agosto; os R$ 20.331,71 de energia pagos
duas vezes em 17/08 (ligação para a Enel); a decisão competência × caixa na baixa
por vencimento; fechar julho no DRE de ARI e TAI; DDL ainda não versionado.

---

## A frase que resume o dia

Sete conclusões confiantes e erradas antes do almoço, quatro erros meus no deploy à
noite, e no meio disso uma integração bancária que funciona, uma parcela conferida
por quatro lados, R$ 20 mil a recuperar e duas brechas de segurança fechadas.

O que fez a diferença não foi eu acertar. Foi ele segurar: *"vai que você errou
novamente"*, *"um banco do tamanho do Santander não cometeria um erro desse"*,
*"vamos testar"*, e *"calma"*.

