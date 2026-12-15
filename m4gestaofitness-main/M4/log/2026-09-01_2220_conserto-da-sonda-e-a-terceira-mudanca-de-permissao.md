---
data: 2026-09-01T22:20:00Z
titulo: O conserto da sonda funcionou e ja provou o proprio valor — e o payables da RDP virou 403 em quarenta minutos
estado: NO AR EM PRÉ-VISUALIZAÇÃO, e94db076
---

Commit **`e94db0766d6890b5a32d24f8406d79817b7f227d`**, *"Corrigiu sonda de Integração-Evo"*.
Dois arquivos, ambos declarados. `urlDoCaminho` delega para `urlDaAmostra`, o `veredictoSonda`
com os cinco casos, os contadores passam a vir de `EVO_CATALOGO.length` — **e de brinde o agente
achou um "33 caminhos" que ainda estava escrito à mão no tooltip.**

⚠️ **Correção de um registro meu:** eu escrevi que o 59 tinha esquecido de pôr
`/api/v2/sales/{idSale}` em `EVO_NAO_SONDAVEIS`. **Ele já estava lá desde antes.** Li a lista
depressa e acusei em falso — o que a própria skill de conferência avisa que custa mais caro que não
achar nada.

#### ⭐ O conserto se provou na primeira rodada

**`/api/v1/receivables` passou de 400 para 200.**

Ele tem `amostraQuery` com janela de data desde sempre, e a sonda nunca a usava — por isso dava
*"400, quer filtro de data"* em todas as rodadas de todas as unidades desde agosto.
**Agora recebe as datas e responde.** RDP foi de 25 para **26 de 38**.

> ⭐ **É a prova de que o defeito era o que eu disse que era**, e não uma teoria sobre o código.
> Um caminho que "não respondia" há semanas respondia o tempo todo — a chamada é que estava
> incompleta.

#### 🔴 E apareceu a terceira mudança de permissão do dia

**`/api/v1/payables` na Rio das Pedras: 200 às 18h27, 403 às 19h06.** Quarenta minutos.

E `payables` **não tem `amostraQuery`** — a mudança do 60 só trocou `?take=1` por `?take=3` nesse
caminho. **Não é o conserto que causou isso.**

Somando o dia:

| | quando | de | para |
|---|---|---|---|
| `voucher` na ARI | 04h → 18h | 403 | 200 |
| `payables` na ARI | 04h → 18h | 200 | 403 |
| **`payables` na RDP** | **18h27 → 19h06** | **200** | **403** |

⚠️ **Duas explicações possíveis, e eu não consigo separar daqui:**

1. **Alguém está editando os tokens hoje.** Plausível — a permissão é caixinha na tela do EVO, e
   pode haver gente mexendo.
2. ⭐ **O 403 não significa só "sem permissão".** A documentação diz que, ao estourar o limite do
   plano, *"não será possível realizar novas requisições até a renovação do período"* — **e não diz
   qual código HTTP devolve.** Hoje gastamos **152 requisições só de sonda** (38 × 4 rodadas) mais
   **~500 de coleta na RDP**. Se o teto for o do API Plus — 100 por dia —, estouramos há muito.

> ⭐⭐ **A tela de Consumo do EVO deixou de ser curiosidade e virou o item mais urgente da lista.**
> É ela que separa "a caixinha não está marcada" de "a cota acabou" — e **essas duas coisas pedem
> ações opostas**: uma é pedir ao TI, a outra é esperar o mês virar ou contratar o Pro.
> **Enquanto não soubermos, qualquer pedido de liberação pode ser sobre um endpoint que está
> liberado.**

#### O `receivables-conciliation` continua 500 — e agora o teste é válido

Agora ele **é** chamado com `conciliationType=1&chargeDateStart=…&chargeDateEnd=…`, e continua
**500 nas três**. Desta vez a afirmação é legítima: **com os obrigatórios, dá 500.**

⚠️ **Mas ainda não sei a causa**, e há uma que não posso descartar: **o valor `1` de
`conciliationType` pode ser inválido.** Eu o escolhi por palpite; a documentação não lista os
valores aceitos.

🔴 **E não dá para ver o corpo do erro pela tela:** o botão "ver amostra" só aparece para 2xx e 400.
**Um 500 é justamente o caso em que o corpo mais importa, e é o único que a tela esconde.**
Fica como pendência de uma linha.

#### O quadro da RDP agora — 26 de 38

**403 (8):** `membermembership` · `sales-items` · `employees/permissions` · `invoices` · `service` ·
`pjbank-boletos` · `webhook` · **`payables`** (novo, e suspeito).
**404 (2):** `members/basic` · `latest-transfer` — falta identificador, não é bloqueio.
**400 (1):** `not-renewed`.
**500 (1):** `receivables-conciliation`.

#### Fica aberto

- ⏳ 🔴 **Abrir a tela de Consumo do EVO.** Virou o primeiro item: plano, limite mensal, limite
  diário, consumo de hoje e data de expiração dos três tokens.
- ⏳ Mostrar o corpo do 500 na tela (hoje escondido).
- ⏳ Re-sondar ARI e TAI **depois** de saber do consumo — não antes, para não gastar mais 76
  requisições às cegas.
- ⏳ **Não montar o pedido para o TI enquanto a medição estiver mudando sozinha.**
