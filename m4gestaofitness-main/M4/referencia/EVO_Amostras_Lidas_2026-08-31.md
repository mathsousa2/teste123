---
tipo: referencia
area: evo
---

# O que os endpoints devolvem de verdade — primeiras amostras lidas

**31/08/2026, 23h20.** Build `3959ffab` no preview. Primeira vez que o **conteúdo** dos
endpoints é lido, não só o código de retorno.

Sonda da Rio das Pedras: **24 de 34**, igual a 28/08 — o TI ainda não mexeu nos oito do
pedido.

---

## 1. O de check-ins de agregador devolve vazio

```
GET /api/v1/management/aggregators/checkins/search
    ?startDate=…&endDate=…&take=3        → 200
{ "total": 0, "list": [] }
```

Envelope limpo, status 200, **zero registros** nos últimos 30 dias da Rio das Pedras.

**Ressalva honesta:** os nomes `startDate`/`endDate` são palpite meu — o catálogo da W12
não foi consultado para este endpoint. Um 200 com `total: 0` é compatível com "o filtro
funcionou e não achou nada" **e** com "o filtro foi ignorado e o padrão é vazio". Não dá
para separar as duas sem a documentação.

**Mas a pergunta ficou sem importância**, pelo motivo abaixo.

## 2. O check-in de agregador está na catraca — e vem completo

```
GET /api/v1/entries?registerDateStart=…&registerDateEnd=…&take=3   → 200
```

Três entradas reais de hoje à noite, 31/08 às 23h19. Dezessete campos. Os que importam:

| Campo | Valor real |
|---|---|
| `date` | `2026-08-31T23:19:14` |
| `idMember` | `907160` · `1104515` |
| `idBranch` | `54` |
| `idTurnstile` | `142` · `143` |
| `device` | `Facial` |
| `entryAction` | `entry` |
| **`blockReason`** | **"Diária Totalpass validada com sucesso"** · **"Diária Wellhub validada com sucesso"** |
| `releasesByID` · `idEmployee` · `nameEmployee` | nulos nestas — se preenchem numa liberação manual |

**`blockReason` identifica o agregador em cada entrada, e vem junto com `idMember`.**

Isso é exatamente o insumo da auditoria de R$ 252 mil/mês, e confirma a hipótese que
estava escrita em `Auditorias_Familia_e_Nomes_2026-08-23` desde o começo:
*"agregador paga por check-in, e o check-in está na catraca."*

Eu passei três dias atrás do endpoint de agregador. **A resposta estava no log da
catraca.**

### O que dá para calcular agora, e o que ainda falta

Com `idMember` + `blockReason` + `date` + `idBranch`, sai:

- check-ins por agregador, por mês, por unidade;
- **check-ins por usuário** — que é o que a fórmula exata exige.

A fórmula do repasse é `Σ por usuário: mín(check-ins do mês, teto do plano) × valor do
plano`. Falta **o teto e o valor por plano**, que são cláusula de contrato e vêm das
perguntas à TotalPass e à Wellhub — não de API.

E falta uma coisa que a catraca não diz: **qual plano do agregador o usuário tem**
(TP1, TP2, TP3). O `blockReason` diz o agregador, não o plano. Enquanto isso não vier,
dá para calcular **limites** (mínimo e máximo do repasse esperado) e, principalmente,
**detectar mudança de um mês para o outro** — que era o valor declarado como aceitável.

### E um segundo achado no mesmo endpoint

`releasesByID`, `idEmployee` e `nameEmployee` existem e vêm nulos numa entrada normal.
Numa **liberação manual** eles se preenchem. Ou seja: a auditoria de *"quem deixou entrar
quem não pagou"* — que está dentro do escopo de fraude do Gustavo — é viável com este
mesmo endpoint, sem depender de mais nada.

## 3. `payables` é mais completo do que eu esperava

```
GET /api/v1/payables?take=3   → 200, array puro
```

Seseis campos por conta a pagar:

`idPayable` · `description` · **`recipient`** · **`costCenter`** (objeto) ·
`inputDate` · **`dueDate`** · **`paymentDate`** · **`competenceDate`** ·
`cancellationDate` · **`ammount`** · **`ammountPaid`** · `status` (objeto) ·
`destination` · `bankAccount` · `beneficiary` · `categories` · `observation`

Três coisas que valem destacar:

1. **`competenceDate` e `paymentDate` vêm separados.** A pergunta de regime — mês de uso
   contra mês de pagamento, que no Legal virou uma pergunta manual por contrato — aqui
   vem respondida pelo dado.
2. **`ammount` e `ammountPaid` separados.** Previsto contra pago, sem cálculo.
3. **`costCenter` e `bankAccount` como objeto**, não texto. Classificação já estruturada.

É um feed de contas a pagar completo. Substitui a digitação manual de 100% da despesa.

## 4. `employees` confirma a limitação prevista

```
GET /api/v2/employees?take=3   → 200
```

`idEmployee` · `idBranch` · `branchName` · `name` · `cpf` · **`accessProfile`** ·
`status` · `login` · `lastAccessDate` · **`permission`** · `jobPosition` · `telephone` ·
`photoUrl`

`accessProfile` e `permission` vêm como **texto livre**, exatamente como registrado em
24/08. Dá para chegar em *"fulano tem o perfil X"*, não em *"fulano podia dar desconto"*.

**Uma pergunta que ficou aberta e é importante:** `employees` dá a lista da equipe, mas
não liga funcionário a venda. O elo teria de vir de um `idEmployee` dentro de
`/api/v2/sales` — **e isso ainda não foi verificado.** Sem esse campo, temos o cadastro
da equipe e continuamos sem saber quem vendeu. É a próxima amostra a ler.

---

## O que muda no plano

| Antes | Agora |
|---|---|
| Auditoria de agregadores dependia do endpoint de check-in do EVO, que estava sem leitura | **Depende do log da catraca, que já responde e traz usuário e agregador** |
| Despesa dependia de `payables` abrir | `payables` abriu e o formato cobre tudo o que o DRE precisa |
| Consultor da venda dependia de `employees` abrir | `employees` abriu, mas **falta confirmar se a venda carrega `idEmployee`** |

## Próximas amostras a ler

1. **`/api/v2/sales`** — tem `idEmployee`? É o que decide a auditoria de venda irregular.
2. **`/api/v3/membership`** — traz meios de pagamento permitidos por plano? Era a
   pergunta 3 feita à franqueadora e pode estar respondida no próprio dado.
3. `/api/v1/voucher` — formato das campanhas.
4. `/api/v2/configuration/gateway` — meios de pagamento aceitos pela unidade.

