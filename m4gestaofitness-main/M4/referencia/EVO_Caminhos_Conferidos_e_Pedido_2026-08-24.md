---
tipo: referencia
area: evo
---

# Pedido de liberação — EVO API · versão final conferida

**24/08/2026.** Todos os 41 caminhos abaixo foram conferidos um a um no catálogo
oficial da EVO, pelo exemplo `curl` de cada página — não pelo nome do endpoint.
**Todos são GET.**

Host de produção: `https://evo-integracao-api.w12app.com.br`

---

## Versão WhatsApp — para o TI da franqueadora

> Oi! Tudo bem?
>
> Aqui é o Gustavo, da Rio das Pedras. Preciso de uma ajuda com a integração da
> API do EVO.
>
> A chave que a gente usa aqui está com o acesso bem restrito. Testamos 13
> endpoints e só o de recebíveis responde — o resto todo dá 403. Até o de
> configuração da filial, que é o mais básico de todos, está bloqueado. Pelo
> jeito não é permissão faltando aqui e ali, é o perfil da chave mesmo.
>
> O que eu precisava era liberar o **perfil completo de leitura**.
>
> Explico o porquê: estou montando o controle financeiro da unidade e hoje quase
> tudo é digitado na mão — a despesa inteira, linha por linha, todo mês; alunos
> ativos; inadimplentes. E tem uma coisa que me preocupa mais que o resto: a
> gente repassa cerca de **R$ 252 mil por mês** para Wellhub e TotalPass, o
> contrato é por check-in com teto por aluno, e hoje eu não tenho como conferir
> se o valor está certo.
>
> É **tudo leitura**, não vou escrever nada no EVO. Tenho a lista completa com o
> caminho exato de cada endpoint, cerca de 40, todos GET — te mando aqui.
>
> Uma dúvida só: o endpoint de planos traz os **meios de pagamento permitidos**
> de cada plano? É o que me deixa saber se uma cobrança saiu da regra.
>
> Valeu demais!

**Confirmado pelo Gustavo (24/08):** a franqueadora libera direto, sem precisar
acionar a EVO/W12, e a liberação vale para as três unidades. As duas perguntas que
havia sobre isso saíram da mensagem.

---

## Versão para e-mail ou ticket

> Bom dia! Preciso de ajuda com a integração da EVO API.
>
> Nossa chave (unidade Rio das Pedras) está com o perfil restrito: de 13 endpoints
> que testamos, só o `GET /api/v1/receivables` responde — os outros 12 voltam
> **403**, incluindo o `GET /api/v1/configuration`. Como até o mais básico foi
> negado, parece ser o perfil da chave e não permissão item a item.
>
> **O ideal é liberar o perfil completo de leitura.** Estamos montando o controle
> financeiro da unidade e hoje quase tudo é digitado à mão. Em resumo, para que
> serve:
>
> - **Agregadores** — o contrato com Wellhub e TotalPass é por check-in, com teto
>   por aluno. São **R$ 252 mil por mês** de repasse e hoje não temos como
>   conferir se o valor está certo.
> - **Planos e alunos** — o recebível não diz de qual plano ele é, então não
>   conseguimos verificar se o preço cobrado bate com a tabela.
> - **Vendas e funcionários** — a venda é diferente da cobrança (um plano 12x é
>   1 venda e 12 cobranças) e precisamos saber quem vendeu para auditar desconto
>   fora do padrão.
> - **Contas a pagar** — hoje **100% da despesa é digitada à mão**, linha por
>   linha, todo mês.
> - **Entradas da catraca** — auditar liberações manuais de acesso.
> - **Indicadores** — inadimplentes, ativos e não renovados, hoje digitados à mão.
>
> **É tudo leitura. Não vamos escrever nada no EVO.** Segue em anexo a lista
> completa com o caminho exato de cada endpoint, todos `GET`.
>
> Três perguntas:
>
> 1. Vocês conseguem liberar direto ou precisa acionar a EVO/W12? É só para eu
>    saber o prazo e não ficar cobrando à toa.
> 2. A liberação vale para as **três unidades** (Rio das Pedras, Aricanduva e
>    Taipas) ou precisa ser uma por filial?
> 3. O retorno de `GET /api/v3/membership` traz os **meios de pagamento
>    permitidos** por plano? É o que nos permite dizer que uma cobrança saiu da
>    regra.
>
> Obrigado!

---

## Anexo — lista completa

Todos `GET`. Host `https://evo-integracao-api.w12app.com.br`.

### Agregadores

| Caminho | Para quê |
|---|---|
| `/api/v1/management/aggregators/checkins/search` | Check-ins por aluno, por agregador, por data. Base da conferência do repasse. |

### Planos, contratos e alunos

| Caminho | Para quê |
|---|---|
| `/api/v3/membermembership` | Qual plano cada aluno tem |
| `/api/v1/membermembership/{idMemberMembership}` | Preço efetivamente praticado no contrato |
| `/api/v3/membership` | Tabela de planos |
| `/api/v1/membership/category` | Categorias de plano |
| `/api/v2/members` | Base de alunos |
| `/api/v2/members/{idMember}` | Ficha do aluno |
| `/api/v2/members/active-members` | Alunos ativos por filial |
| `/api/v1/members/services` | Serviços e extras vendidos por aluno |
| `/api/v1/members/{idMember}/creditcard` | Cartão em arquivo — detecta recorrente sem cartão e cartão vencido |
| `/api/v1/members/latest-transfer` | Transferência entre unidades (distorce a contagem de check-in) |

### Vendas e equipe

| Caminho | Para quê |
|---|---|
| `/api/v2/sales` | As vendas |
| `/api/v2/sales/{idSale}` | Venda individual |
| `/api/v1/sales/sales-items` | Itens da venda |
| `/api/v1/sales/by-session-id` | Liga venda à sessão de pagamento |
| `/api/v2/employees` | Equipe, com perfil de acesso |
| `/api/v1/employees/permissions` | Catálogo de perfis de permissão |

### Financeiro

| Caminho | Para quê |
|---|---|
| `/api/v1/receivables` | **já funciona hoje** — referência |
| `/api/v1/receivables/debtors` | Inadimplência |
| `/api/v1/receivables/receivables-conciliation` | Relatório de conciliação de recebíveis |
| `/api/v1/receivables/charge-batches/{chargeBatchId}` | Resultado das tentativas de cobrança em lote |
| `/api/v1/payables` | Contas a pagar — a despesa lançada no EVO |
| `/api/v1/costcenter` | Centro de **custo** (Payables) |
| `/api/v1/revenuecenter` | Centro de **receita** (Receivables) |
| `/api/v1/bank-accounts` | Contas bancárias cadastradas |
| `/api/v2/invoices/get-invoices` | Notas fiscais |

### Acesso

| Caminho | Para quê |
|---|---|
| `/api/v1/entries` | Log de entradas da catraca |
| `/api/v2/accessControl/turnstiles` | Catracas cadastradas |

### Comercial e configuração

| Caminho | Para quê |
|---|---|
| `/api/v1/voucher` | Campanhas e vouchers |
| `/api/v1/voucher/get-codes-by-voucher-id/{idVoucher}` | Códigos de cada campanha |
| `/api/v1/product` | Catálogo de produtos |
| `/api/v1/service` | Catálogo de serviços |
| `/api/v1/partnership` | Convênios e parcerias |
| `/api/v1/configuration` | Configuração da filial |
| `/api/v1/configuration/group-branches` | **Filiais do grupo** — resolve o cadastro de Aricanduva e Taipas |
| `/api/v2/configuration/gateway` | Meios de pagamento que a unidade aceita |
| `/api/v1/configuration/card-flags` | Bandeiras de cartão |
| `/api/v1/configuration/card-translation` | Tradução dos códigos de cartão do gateway |

### Indicadores

| Caminho | Para quê |
|---|---|
| `/api/v2/management/activeclients` | Alunos ativos |
| `/api/v2/management/not-renewed` | Não renovados / churn |

---

## Notas para o Gustavo — não mandar junto

### A conferência era necessária

**A maioria dos caminhos da versão anterior estava errada.** Se tivesse ido como
estava, boa parte do pedido seria de endpoint inexistente. Corrigidos:

| Eu tinha escrito | O correto |
|---|---|
| `member-memberships/summary` | `/api/v3/membermembership` |
| `memberships` | `/api/v3/membership` (v3, singular) |
| `memberships categories` | `/api/v1/membership/category` |
| `members` | `/api/v2/members` |
| `sales`, `sale-by-id` | `/api/v2/sales`, `/api/v2/sales/{idSale}` |
| `employees` | `/api/v2/employees` |
| `cost-center` | `/api/v1/costcenter` (uma palavra) |
| `receivables/debts` | `/api/v1/receivables/debtors` |
| `vouchers` | `/api/v1/voucher` (singular) |
| `management/active-clients` | `/api/v2/management/activeclients` |
| `management/non-renewed` | `/api/v2/management/not-renewed` |
| `invoices` | `/api/v2/invoices/get-invoices` |
| `products`, `services`, `partnerships` | singular: `product`, `service`, `partnership` |

E o host: o certo é **`evo-integracao-api.w12app.com.br`**, com `-api` no meio.

**Correção de uma correção minha.** Ontem escrevi que `access-control/turnstiles`
seria `/api/v1/access-control/turnstiles`. **Errado.** O correto é
`/api/v2/accessControl/turnstiles`, em camelCase — que é exatamente o que a sonda
de 20/08 usou. A sonda estava certa; a "correção" é que estava errada.

A API mistura versões dentro da mesma seção: `members` é v2 no perfil e v1 em
services, creditcard e latest-transfer; `configuration` é v2 no gateway e v1 nas
bandeiras; `employees` é v2 na lista e v1 nas permissões. Por isso o pedido tem
de ir com o caminho escrito, nunca só com o nome.

### O que cortei

**`activities`** (catálogo de aulas) e **`prospects`** (leads). Não servem a
nenhum dos seis objetivos. Pedido enxuto passa mais rápido.

### Duas coisas que eu ia perguntar e já sei responder

**O log de entradas identifica liberação manual e quem liberou? Sim.**
`GET /api/v1/entries` devolve `releasesByID`, `nameEmployee`, `idEmployee`,
`entryType`, `entryAction`, `blockReason` e `idTurnstile`. A auditoria de
liberação manual é viável — não precisa perguntar.
Filtros: `registerDateStart`, `registerDateEnd`, `take` (máx 1000), `skip`,
`idMember`, `idProspect`, `idEmployee`.

**"Quem pode conceder desconto" sai da API? Não direito.**
`GET /api/v1/employees/permissions` devolve o *catálogo de perfis*
(`idPermission`, `namePermission`, filial, status) — não a atribuição por pessoa.
`GET /api/v2/employees` traz `accessProfile` e `permission`, mas como **texto
livre**. Dá para cruzar e chegar em "fulano tem o perfil X", mas não em "fulano
pode dar desconto", a menos que os perfis da instância já estejam nomeados com
disciplina. **A auditoria vai apontar o desconto fora do padrão e o consultor da
venda; não vai provar quem autorizou.** Vale saber antes de prometer.

### Limites que valem registrar

- `/api/v3/membermembership`: `take` máximo **25** por página. Base de ~1.700
  alunos = ~68 requisições por varredura.
- `/api/v1/management/aggregators/checkins/search`: `take` máximo **50**.
  Junho teve 11.698 check-ins de GymPass — ~234 requisições só para um agregador,
  num mês.
- `/api/v1/members/{idMember}/creditcard`: **uma chamada por aluno**, não há
  listagem em lote.
- `active-members`, `activeclients` e `not-renewed` devolvem **XML**, não JSON.

Isso não muda o pedido, mas muda o desenho da carga histórica.

