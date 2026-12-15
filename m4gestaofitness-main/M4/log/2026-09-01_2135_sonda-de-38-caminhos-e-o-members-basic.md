---
data: 2026-09-01T21:35:00Z
titulo: Sonda de 38 caminhos rodada — o members/basic nao e a porta que eu sugeri, e o webhook esta 403
estado: MEDIÇÃO EM PRODUÇÃO (59 aplicado, f8fd4685, não publicado)
---

O 59 entrou limpo: **um arquivo, `evoCatalogo.ts`**, com as quatro correções e os quatro caminhos
novos. ⚠️ **Uma omissão pequena:** o prompt pedia acrescentar `/api/v2/sales/{idSale}` a
`EVO_NAO_SONDAVEIS` e isso não foi feito. Não atrapalha nada hoje.

**Sonda na Rio das Pedras: 25 de 38 respondem** (era 24 de 34).

#### 🔴 Correção de uma afirmação minha, de vinte minutos atrás

Eu escrevi que `/api/v1/members/basic` **"pode destravar a auditoria da carteira"** e que a frase
*"depende da franqueadora"* estava apoiada em nunca termos tentado a outra porta.

**Medido: `/api/v1/members/basic` devolve 404.** E, o que é mais decisivo, o Swagger diz que a
resposta 200 é **`$ref: MembersBasicApiViewModel`** — **um objeto, não um array**. Os parâmetros
são `email · document · phone · idMember · take · skip`, todos opcionais, e chamado sem nenhum
identificador ele dá 404.

> ⭐ **É um buraco de fechadura, não uma porta.** O dado existe e é alcançável — **um aluno por
> chamada**. Com ~6.000 alunos a 35 req/min, a carteira de uma unidade sai em **~3 horas**.
> Tecnicamente possível como rotina noturna; inútil como botão.

⚠️ **E o pedido à franqueadora continua sendo o certo:** `/api/v3/membermembership` faz **em uma
chamada** o que este faz em seis mil. **Não mudar a prioridade da mensagem para o TI.**

> ⭐ **Terceira vez hoje que eu tive de desdizer uma inferência minha** — depois do "R$ 7.912 de
> desconto irregular" e da "auditoria de preço deu limpa". **O padrão: encontrei um caminho com o
> campo certo e chamei de solução antes de olhar a forma da resposta.** Existir o campo e ser
> utilizável em volume são duas perguntas, e eu respondi a segunda com a primeira.

⚠️ **O 404 em si não está explicado, e não vou fingir que está.** Pode ser "diga qual aluno" — a
forma do modelo sugere isso — ou pode ser indisponível para o nosso perfil. **Um 403 seria a
resposta de permissão; 404 não é.** Para separar, falta uma amostra com `idMember` real.

#### ⭐ O webhook está respondido: 403

`/api/v2/webhook` → **403**. A mensagem para o TI trata isso como **pergunta** (*"esse recurso está
disponível para o nosso perfil?"*). **Está respondida: existe e está bloqueado.**

> **Vira pedido, não pergunta** — e continua sendo o de maior retorno de longo prazo, porque
> substitui a varredura inteira por evento.

#### O `receivables-conciliation` continua 500 — mas o diagnóstico mudou

Agora ele é chamado **com os três obrigatórios** (`conciliationType=1`, `chargeDateStart`,
`chargeDateEnd`) e **continua 500**.

⚠️ **Duas causas possíveis e não separáveis daqui:** o valor `1` de `conciliationType` pode ser
inválido, ou o erro é do lado deles. **O que não é mais possível dizer é "instabilidade da EVO"
sem ressalva** — e o que estava na mensagem para o TI (*"se vocês quiserem abrir chamado"*)
continua tendo de sair.

#### ⭐ Um 500 que era instabilidade mesmo

`/api/v1/receivables/debtors` deu **500** na Aricanduva e na Taipas às 04h e **200** na Rio das
Pedras na mesma rodada. Agora deu **200**. **Confirmado: aquele era instabilidade real.**
É o único que sobra no item de "não é permissão" da mensagem.

#### O quadro da RDP depois do 59

| | |
|---|---|
| Respondem | **25 de 38** |
| **403** (8) | `membermembership` · `sales-items` · `employees/permissions` · `invoices` · `service` · `bank-accounts` · `pjbank-boletos` · **`webhook`** |
| **404** (2) | `members/basic` · `members/latest-transfer` |
| **400 esperado** (2) | `receivables` · `not-renewed` — querem filtro |
| **500** (1) | `receivables-conciliation` |

**Novos que responderam 200:** `configuration/occupation`.
**Confirmados 200 e antes não medidos como tal:** `sales/by-session-id`, `members/services`,
`partnership`, `debtors`.

#### Fica aberto

- ⏳ **Amostra de `members/basic` com um `idMember` real** — separa "diga qual aluno" de
  "indisponível". É uma linha de `amostraQuery`.
- ⏳ **Atualizar a mensagem para o TI antes de mandar**, em três pontos: o webhook vira pedido, o
  `receivables-conciliation` sai do item de instabilidade, e sobra só o `debtors` — que agora
  respondeu 200 e talvez nem valha citar.
- ⏳ `/api/v2/sales/{idSale}` não entrou em `EVO_NAO_SONDAVEIS`.
- ⏳ Rodar a sonda nas outras duas unidades: os 403 podem não ser iguais.
