---
tipo: referencia
area: finance
---

# Wellhub — o que existe de API, lido no portal oficial

**01/09/2026.** Pesquisa feita direto em `developers.wellhub.com` (o portal é uma aplicação
que só renderiza no navegador — o `WebFetch` devolve a casca; foi preciso abrir no navegador
para ler o conteúdo). Tudo abaixo é citação ou paráfrase do texto oficial, não dedução.

---

## A resposta em uma linha

⭐ **Não existe API de leitura para a academia.** Tudo que a Wellhub expõe ao parceiro é
**escrita** (validar um check-in) e **push** (webhook avisando que houve check-in). O
histórico de check-ins e qualquer informação financeira existem **só no Portal do Parceiro**,
como tela — a própria FAQ diz isso com todas as letras.

---

## O catálogo completo

| Produto | Versão | Para quem | Serve para nós? |
|---|---|---|---|
| **Access Control API** | 1.0 | Fitness Partners, Partner Apps | **Sim** — é a nossa |
| **Booking API** | 1.0 | Fitness Partners, Partner Apps | Só se vendermos aula agendada |
| **Partner App APIs** | 1.0 | Partner Apps | Não — é para app de bem-estar, não academia |
| **Integration Setup API** | 1.0 | Clients, Fitness Partners | Não — é para o CMS (o EVO), não para nós |
| **API de elegibilidade / Payroll / SFTP** | — | Corporate Clients | Não — é o lado do RH da empresa cliente |

### Hosts

| Ambiente | URL |
|---|---|
| Produção (Access Control + Booking) | `https://api.partners.gympass.com` |
| Sandbox | `https://apitesting.partners.gympass.com` |
| Integration Setup | `https://api.partners-integrations.gympass.com` |
| Events API (apps de bem-estar) | `https://api.wellness.gympass.com` |

O domínio `gympass.com` continua sendo o técnico, mesmo depois da mudança de marca.

---

## Access Control API — endpoint por endpoint

| Método | Caminho | O que faz |
|---|---|---|
| **POST** | `/access/v1/validate` | Valida a entrada do usuário e, nas palavras deles, *"consequently generates transactions to pay them later"* |
| **POST** | `/access/v1/code/:wellhub_id` | Cria um *custom code* (QR, PIN) associado ao usuário e à unidade |
| **PUT** | `/access/v1/code/:wellhub_id` | Atualiza o código |
| **DELETE** | `/access/v1/code/:wellhub_id` | Apaga o código |

⭐ **Não existe um único `GET`.** Não há endpoint de histórico, de listagem, de relatório nem
de financeiro.

### O que o `validate` devolve

```json
{ "metadata": { "total": 1, "errors": 0 },
  "results": {
    "user": { "gympass_id": "XXXXXXXXXXXXX" },
    "gym":  { "Id": XXX,
              "product": { "Id": XXX, "description": "XXXXXXX" } },
    "validated_at": "2020-02-19T18:00:53Z" } }
```

⭐ **O `product` é o plano do usuário.** A FAQ confirma: *"I have more than one product, how do
I know if the user has checked-in for the correct one?" → "Access Control API returns the
product chosen by the user on its validation response."* É o único lugar em que o plano do
aluno aparece — **e só no instante da validação, nunca depois**.

⚠️ **Valor em reais não aparece em nenhum campo, em nenhuma resposta.**

### Autenticação

- `Authorization: Bearer {token}` + header obrigatório `X-Gym-Id`.
- **O mesmo token serve para Access Control e Booking.**
- Token pedido à Tech Sales: **`integrations@gympass.com`**, ou pelo gerente de conta.
- *"There are no extra costs charged by Gympass for partners who want to integrate."*
- ⭐ **Rede:** *"it is currently possible to create a single API Key for a network of gyms"* —
  uma chave só para as três unidades, com o `X-Gym-Id` separando cada uma. **Exatamente o
  contrário do EVO**, onde cada unidade tem a sua secret key.
- Autenticação inválida devolve **401**. Chave revogada devolve **403**.
- Sem SDK. Só JSON.

---

## O webhook de check-in — o que a Wellhub empurra sozinha

`POST` na URL que a gente registrar. Payload completo:

```json
{ "event_type": "checkin",
  "event_data": {
    "user": { "unique_token": "0123456789012", "first_name": "...", "last_name": "...",
              "email": "...", "phone_number": "..." },
    "location": { "lat": 51.4937541, "lon": 0.0633661 },
    "gym": { "id": 123456, "title": "Name of the Gym",
             "product": { "id": 1, "description": "Description of product" } },
    "timestamp": 1666629613 } }
```

- **Segurança:** header `X-Gympass-Signature` = **HMAC-SHA1** do corpo com um *secret* fornecido
  pela Tech Sales, em maiúsculas. Eles recomendam verificar sempre.
- **Retry:** tempo de resposta 1 s; se não responder, **3 tentativas imediatas** — e acabou.
  Quem não guardar na hora, perde.
- `unique_token` e `gympass_id` são **a mesma coisa** (nomes de épocas diferentes).
- ⚠️ **Sem valor monetário.**

### Catálogo de eventos de webhook

| Evento | API |
|---|---|
| `booking-requested` | Booking |
| `booking-canceled` | Booking |
| `booking-late-canceled` | Booking |
| `checkin-booking-occurred` | Booking |
| **`checkin`** | **Access Control** |
| `SYSTEM_INTEGRATION_REQUESTED` | Integration Setup |

---

## Regras de negócio que a documentação oficial confirma

1. ⭐ **Um check-in pago por dia por usuário.** Erro literal: *"Check-In already validated —
   You already validated a check-in for this user today. **Only one daily check-in is allowed
   per user**."* Isso fecha o teto por cima: 13 check-ins/mês não podem ser 13 no mesmo dia.
2. **O check-in expira.** Erro `Check-In expired`.
3. **O aluno tem de fazer check-in no app antes de passar na catraca.** Sem check-in prévio, a
   validação é negada — *"If there is no check-in for the user, the validation request is
   denied."*
4. **A integração não altera o fluxo de pagamento** — *"The accesses validated by the
   integration with Gympass do not alter the current payment flow."*
5. ⭐ **O EVO está na lista oficial de CMSs já integrados na LATAM** (ao lado de NextFit,
   CrossX, Tecnofit, Pacto, Bewe, Mis Actividades, SocioPlus). **É por isso que o
   `blockReason` da nossa catraca já diz "Diária Wellhub validada com sucesso"** — a validação
   já passa pelo EVO hoje.
6. Timeout do validate pode ser repetido sem risco: *"No more than one validation will be
   recorded for the same access."*

---

## Onde está o histórico — a resposta textual da FAQ

> **"Can I consult the validations made through Access Control API?"**
> *"The **Partners Portal** has an area called **Check-in List**, that offers the list of all
> validated check-ins, **in real time**. The list of validations performed on the current day
> can also be accessed through the **Validation Page**."*

⭐ **É tela, não API.** E o acesso a essas telas é liberado pelo time de relacionamento da
Wellhub aos pontos de contato do parceiro.

---

## O que isso significa para o M4

### O que **não** dá para fazer

- ❌ Puxar histórico de check-ins da Wellhub por API. Não existe.
- ❌ Puxar valor por check-in, teto, faixa ou extrato de repasse por API. Não existe.
- ❌ Reconstruir os doze meses passados pela API. Webhook só vale do dia em que for ligado
  para frente.

### O que **dá**, e já está quase pronto

⭐ **A fonte de check-in que a gente precisa já está no EVO.** O `GET /api/v1/entries` devolve
`blockReason` = *"Diária Wellhub validada com sucesso"* junto com `idMember`, `idBranch`,
`date` e `idTurnstile`. Isso é **o mesmo evento**, pelo caminho que já está liberado e que
**tem histórico** — coisa que a API da Wellhub não tem.

**Conclusão prática: não vale pedir chave da Access Control API para auditar.** Ela serve para
operar a catraca, e a catraca já opera pelo EVO. Para auditoria, o EVO é estritamente melhor,
porque responde ao passado.

### As duas coisas que a API da Wellhub daria e o EVO não dá

1. **O `product` do usuário** — qual plano da Wellhub o aluno tem. Chega no webhook e na
   resposta do validate. **Se o valor por check-in variar com o plano do aluno** (contradição
   ainda aberta), esse campo é o que fecha a conta exata. Mas só a partir do dia em que o
   webhook for ligado.
2. **Nome, e-mail e telefone do usuário** — o webhook traz. Não serve à auditoria financeira e
   traz obrigação de LGPD junto. **Não pedir.**

### O caminho realista para confirmar valor e teto

1. **Portal do Parceiro → Check-in List.** É a lista oficial de check-ins validados. Cruzada
   com o repasse do extrato, dá o valor médio por check-in **medido**.
2. **O contrato**, que continua sendo a única fonte de valor, teto e carência.
3. **A catraca do EVO**, para o histórico e para a contagem por unidade.

---

## Ressalvas honestas

- ⚠️ A documentação pública **não menciona teto mensal por usuário em lugar nenhum**. O único
  limite documentado é **um check-in por dia**. O teto de 13 vem do contrato, não da API.
- ⚠️ Não foi possível ver o Portal do Parceiro por dentro — não temos acesso a ele nesta
  sessão. Tudo que se afirma sobre o Portal vem da FAQ oficial.
- ⚠️ Um PDF que apareceu na busca (*"Gym Pass API Endpoints Doc"*, com `POST /users`,
  `GET /check-ins/history`, `GET /check-ins/metrics`) **não é da Wellhub**. É um projeto de
  curso da Rocketseat que imita a Gympass. **Descartado.** Se aparecer de novo numa pesquisa,
  é falso positivo.

