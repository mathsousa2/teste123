---
tipo: referencia
area: finance
---

# Wellhub e TotalPass — o que dá para integrar e o que não dá

**23/08/2026** · pesquisa pedida pelo Gustavo · atualizado depois de ler o índice
completo de `dev.totalpass.com/llms.txt`

## Correção de duas coisas que eu disse antes

**1. "Existem endpoints de analytics que resolvem."** Errado. A família
`api-company-analytic-*` é do lado da **empresa cliente** que compra TotalPass
para os funcionários, não da academia. As descrições não deixam dúvida:
*"beneficiaries associated with **the company group**"*, *"the most popular gyms
visited by **the company's beneficiaries**... among **employees**"*, e há até um
`GET /api/companies/v1/payroll-discounts` (desconto em folha). Nada disso é nosso.

**2. "Sem consulta de histórico, a auditoria fica aproximada."** Errado também, e
desta vez para melhor — ver abaixo.

## O que a ACADEMIA tem, de fato

Autenticação: `POST /partner/auth` com `place_api_key` (gerada pela academia) e
`partner_api_key` (fornecida pelo suporte de Academias da TotalPass). Devolve JWT
que **expira a cada 24 horas**.

### O webhook de check-in resolve o problema

O payload está documentado literalmente:

```json
{
  "type": "CHECK_IN_CREATED",
  "endpoint": "https://admin.../api/v1/webhook_confirmations/<token>",
  "check_in": {
    "started_at": "2024-08-07T17:54:16.271-03:00",
    "plan_code": "59TADO9F",
    "expires_at": "2024-08-07T19:24:16.271-03:00"
  },
  "place":  { "place": "5e70...", "name": "Batatinha", "code": "59TADO9F" },
  "user":   { "name": "...", "email": "...", "phone": "...",
              "document_number": "66844563680", "document_type": "cpf",
              "code": "EQ2B3FBK" }
}
```

Traz **`check_in.plan_code`** (o plano do usuário) e **`user.code`** (identificador
estável do usuário), além do CPF e do horário.

**Consequência:** guardando cada check-in recebido, dá para calcular o repasse
esperado **exatamente**, não por aproximação:

```
esperado = Σ por usuário:  mín(check-ins do usuário no mês, teto do plano) × valor do plano
```

O teto é por usuário, e o `user.code` permite contar por usuário. Fecha.

### `GET /partner/plans` — "Get Place Plans"

Devolve os **planos ativos da academia** com `code` e `externalReference`. É a
fonte para cadastrar TP1, TP1+, TP2, TP3 sem digitar à mão. **Não traz valor por
check-in nem teto** — isso é cláusula de contrato, entra no cadastro manualmente.

### O que NÃO existe para a academia

- **Nenhum endpoint para consultar check-ins passados.** Só o webhook, ao vivo.
- **Nenhuma API de repasse, faturamento ou valor pago.**
- `GET /partner/slot` existe, mas é reserva de aula, não check-in, e a janela
  máxima é de 30 dias.

## As duas consequências operacionais que mudam a ordem das coisas

### 1. O histórico só começa quando o webhook for registrado

Não há backfill. **Cada dia sem o webhook ativo é um dia que nunca poderá ser
auditado.** Isso muda a prioridade: registrar o webhook é urgente por si só,
independente de quando a tela de auditoria for construída.

### 2. Registrar o webhook pode derrubar a catraca — cuidado

O webhook não é só notificação: o parceiro precisa **responder com um POST para
liberar a entrada**, dentro de 90 minutos. Se a academia já tem integração de
controle de acesso (a TotalPass documenta integração com o sistema Pacto, por
exemplo), **a URL registrada hoje aponta para esse sistema**. Registrar a nossa
por cima pode significar que ninguém mais valida — e o aluno não entra.

**O passo seguro é `GET /partner/webhook/get`**, que lista as URLs registradas
hoje sem alterar nada. Só depois de saber quem está lá se decide o que fazer.

Também consta: *"Currently, the only available type is 'CHECKIN'."*

## O modelo de pagamento (confirmado pelo Gustavo)

Contrato é **por plano e por check-in**: um valor por check-in (ex. R$ 11,10) e um
**teto de check-ins pagos por usuário no mês** (ex. 12). Depois do teto, check-in
adicional vale R$ 0. Faixa de mercado citada: R$ 8 a R$ 25 por check-in.

### Cadastro necessário, por unidade e versionado por vigência

| Campo | Exemplo |
|---|---|
| Agregador | TotalPass |
| Plano | TP1 · TP1+ · TP2 · TP3 |
| Valor por check-in | R$ 11,10 |
| Teto de check-ins pagos no mês | 12 |
| Vigência | de 01/03/2026 até — |
| Unidade | Rio das Pedras |

## Wellhub

Portal de desenvolvedores existe (`developers.wellhub.com`) com Access Control
API, Check-in Webhook, Booking API, User Status API e Integration Setup API. **Não
consegui ler o conteúdo** — as páginas são renderizadas por JavaScript. A
arquitetura aparenta ser a mesma da TotalPass, mas **isso é inferência**.
Vale repetir para o Wellhub exatamente a mesma investigação: se o webhook traz o
plano e um id de usuário, a mesma conta fecha.

## Os repasses medidos no extrato

| Mês | Wellhub / GymPass | TotalPass |
|---|---|---|
| junho/2026 | 129.867,22 (15/06) | 128.648,76 (22/06) |
| julho/2026 | 118.219,54 (15/07) | 116.081,70 (20/07) |
| agosto/2026 | 130.087,82 (17/08) | 133.511,46 (20/08) |

Mensal, dia 15–17 (Wellhub) e 20–22 (TotalPass). Notícia de 2026 diz que o
Wellhub passou a oferecer **repasse semanal** — o nosso continua mensal.

## Perguntas para a TotalPass

1. Qual URL está registrada hoje no nosso webhook de CHECKIN, e por qual sistema?
2. É possível ter **mais de um assinante** do webhook, ou registrar a nossa URL
   substitui a atual e passa a responsabilidade de validar a entrada para nós?
3. Qual o **valor por check-in e o teto mensal** vigentes por plano na nossa unidade?
4. Como saber quantos check-ins do mês foram pagos a **R$ 0** por teto atingido?
5. Existe extrato de repasse exportável, com valor por check-in?

## Fontes

- [Índice completo da documentação TotalPass](https://dev.totalpass.com/llms.txt)
- [Validate Checkin — payload do webhook](https://dev.totalpass.com/reference/post_webhook-confirmations-token.md)
- [Get Place Plans](https://dev.totalpass.com/reference/get_partner-plans.md)
- [Get All Webhooks](https://dev.totalpass.com/reference/get_partner-webhook-get.md)
- [Auth](https://dev.totalpass.com/reference/post_partner-auth.md)
- [Wellhub developers — Access Control API](https://developers.wellhub.com/product/access-control-api/1.0/getting-started)
- [Quanto a academia recebe por check-in](https://www.remessaonline.com.br/blog/quanto-academia-recebe-por-check-in/)

