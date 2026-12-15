---
data: 2026-09-01T21:55:00Z
titulo: A documentacao oficial da EVO lida — o 403 e caixinha no token, o webhook e plano pago, e o plano gratuito tem teto de 100 requisicoes por dia
estado: PESQUISA NA FONTE + MEDIÇÃO NAS TRÊS UNIDADES
---

Cobrança do Gustavo, com as palavras dele:

> **"se eu tivesse feito uma solicitacao ja teria ter refaze-la novamente, preciso que voce tenha
> certeza do que esta falando, pesquise informacao com certeza em sites oficiais da evo api"**

**Ele está certo.** Eu vinha entregando inferência como achado e desdizendo depois — três vezes só
hoje. Um pedido à franqueadora montado assim teria de ser refeito.

Fonte: **`evohelp.w12app.com.br`**, central de ajuda do fabricante, artigos *"Integração - EVO
API"* e *"Planos - EVO API"*. Lidos pelo Chrome do Gustavo — o `WebFetch` recebe 403.

#### 🔴 1. O 403 não é a franqueadora liberando endpoint. É caixinha marcada no token.

Literal, sobre criar a chave: *"As permissões selecionadas devem estar relacionadas aos dados que a
chave poderá acessar. Cada uma dessas permissões estão ligadas com os endpoints."*
E sobre editar: *"É possível incluir ou excluir as permissões. Clique em Salvar."*

⭐ **Quem criou os nossos três tokens marcou conjuntos diferentes de caixinhas.** É isso, e só isso,
que explica a assimetria entre unidades que eu vinha apresentando como prova de "liberação desigual
da franqueadora" — a leitura estava certa por acaso, pela razão errada.

> **O pedido certo é "editem o token e marquem estas entidades", não "liberem estes endpoints".**
> Não precisa criar chave nova, e o artigo mostra a tela: **Configuração → Integrações → aba
> Tokens → editar**.

As entidades, com o nome que aparece na tela: `MemberMembership` · `Payables` · `Invoices` ·
`Service` · `BankAccounts` · `Voucher` · `Webhook` · `Receivables` · `Sales` · `Members`.

#### 🔴 2. O webhook é plano pago, não permissão

*"Esta funcionalidade faz parte do plano API Pro."*

⚠️ **A mensagem para o TI pergunta se o webhook "está disponível para o nosso perfil", como se
fosse permissão.** É contratação. Pedir isso é pedir upgrade com mensalidade — outra conversa, e
com outra pessoa.

#### 🔴 3. O plano gratuito tem teto de 100 requisições POR DIA

| | API Plus (incluído no EVO Black) | API Pro (contratado na tela) |
|---|---|---|
| Requisições | **1.000/mês, 100/dia** | ilimitado por dia |
| Ao estourar | *"não será possível realizar novas requisições até a renovação do período"* | — |
| Custo | zero | **R$ 39,90/mês + R$ 2,72 por 100 hits diurnas, R$ 1,36 por 100 noturnas** |
| Webhook | não | sim |

**Diurno é 06h00–23h59; noturno é 00h00–05h59.**

⚠️ **Só na Rio das Pedras, hoje, a coleta passou de 500 requisições** — cinco vezes o teto diário
do Plus — **e não fomos bloqueados.** Isso sugere fortemente que já estamos no **API Pro**, e que
**a coleta tem custo por hit que ninguém estava contando.**

⭐ **Não está medido, e não vou afirmar.** A aba **Consumo** do EVO mostra plano, limite e uso por
mês e por token. **É uma tela, e ninguém olhou.**

> ⭐ **Consequência de arquitetura com preço:** hit noturna custa **metade** da diurna. Se o worker
> do EVO for construído, **rodar entre 00h e 05h59 corta a conta pela metade** — e isso nunca
> entrou em nenhuma discussão de desenho porque ninguém sabia que havia conta.

#### ⭐ 4. Duas coisas que ninguém tinha visto

- **Os tokens valem 2 anos.** *"A proximidade da expiração será informada na barra de notificações
  com 30 dias de antecedência."* ⚠️ **Não sabemos a data de criação dos nossos três.** Quando
  expirarem, toda a coleta para de uma vez.
- *"O cabeçalho da resposta sempre informa o número de registros retornados em relação ao total
  disponível."* ⭐ **Existe um cabeçalho com o total em TODOS os endpoints.** A nossa prova de
  completude usa o `total` do corpo, que só existe no de check-in. **Dá para estender a prova a
  todos os coletores lendo o header.**
- **Paginação:** *"retorna, por padrão, 50 registros; alguns endpoints permitem, excepcionalmente,
  até 100"*. ⚠️ **Nosso varredor pede `take=200`** — e observou 200 no check-in, 100 nas vendas.
  Não conflita, mas convém saber que 200 é exceção, não regra.
- Existem duas naturezas de chave: **unidade única** e **multiunidade** (com `id-filial`). ⭐ **As
  nossas três são de unidade única** — a sonda mostrou uma filial só em cada. **Uma chave
  multiunidade coletaria as três de uma vez.**

#### A medição das TRÊS unidades, mesmos 38 caminhos, mesma hora

**RDP 25/38 · ARI 24/38 · TAI 25/38**, sondadas entre 18h27 e 18h44.

**403 nas três (7):** `membermembership` · `sales-items` · `employees/permissions` · `invoices` ·
`service` · `pjbank-boletos` · `webhook`.

**403 em parte:** `payables` → **200 na RDP, 403 na ARI e na TAI**. `bank-accounts` → **403 só na
RDP**. `voucher` → **200 nas três**.

#### 🔴 A permissão da Aricanduva MUDOU entre 04h e 18h de hoje

| | às 04h | às 18h |
|---|---|---|
| `voucher` na ARI | **403** | **200** |
| `payables` na ARI | **200** | **403** |

**Os dois trocaram de lado no mesmo dia.** Ou alguém editou o token da Aricanduva durante o dia, ou
uma das duas medições não é confiável.

> ⭐ **A consequência prática é direta, e é a resposta à cobrança dele:** *medir de novo
> imediatamente antes de enviar o pedido.* **Um pedido montado sobre medição de catorze horas atrás
> pede a coisa errada** — que é exatamente o que ele disse que teria acontecido.

#### O que muda na mensagem para o TI, antes de sair

1. **Trocar "liberem o endpoint" por "editem o token e marquem a entidade"**, citando
   Configuração → Integrações → Tokens → editar.
2. **Tirar o webhook do pedido de permissão** — é upgrade de plano, com preço.
3. **`payables` passa a ser pedido para ARI e TAI**, não só TAI.
4. **`bank-accounts` sai** (não precisamos) e **`voucher` sai** (responde nas três).
5. **`receivables-conciliation` sai do item de instabilidade** — 500 nas três mesmo com os
   obrigatórios, causa desconhecida.
6. **Perguntar o plano contratado e a data de expiração dos três tokens.**

#### Fica aberto

- ⏳ ⚠️ **Olhar a aba Consumo do EVO**: qual plano, qual limite, quanto já gastamos. **Sem isso, não
  sei se a coleta de hoje gerou custo.**
- ⏳ Data de criação/expiração dos três tokens.
- ⏳ Ler o header de total e estender a prova de completude a todos os coletores.
- ⏳ Avaliar chave multiunidade.
- ⏳ Artigo *"Integração via API - EVO e TotalPass"* ainda não lido — pode ter a tarifa e o teto.
