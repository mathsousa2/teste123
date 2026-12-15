---
tipo: referencia
area: evo
---

# EVO — o que a liberação da franqueadora abriu de fato (medido em 27/08)

**27/08/2026, 12h50.** O Gustavo avisou que a franqueadora atualizou os endpoints.
Este documento não repete o aviso — **mede**. Rodei o diagnóstico da tela
`/finance/integracao-evo` no preview, unidade por unidade, e anotei o código de
retorno de cada caminho.

Comparação com o estado de 20/08 registrado em `EVO_API_Inventario_2026-08-20.md`:
naquele dia, de 13 caminhos sondados, **só `/api/v1/receivables` respondia**.

---

## O mapa medido

| Caminho | 20/08 | RDP | ARI | TAI |
|---|---|---|---|---|
| `/api/v1/receivables` | 200 | **200** | **200** | não medida |
| `/api/v1/configuration` | 403 | **200** | **200** | não medida |
| `/api/v1/members?take=1` | 403 | **200** | **200** | não medida |
| `/api/v1/sales?take=1` | 403 | **200** | **200** | não medida |
| `/api/v1/entries?take=1` | 403 | **200** | **200** | não medida |
| `/api/v1/membership?take=1` | 403 | **200** | **200** | não medida |
| `/api/v2/accessControl/turnstiles` | 403 | **200** | **200** | não medida |
| `/api/v1/activities?take=1` | 403 | **200** | **200** | não medida |
| `/api/v1/bank-accounts` | 403 | **403** | **200** | não medida |
| `/api/v1/payables?take=1` | 403 | **403** | **403** | não medida |
| `/api/v1/employees?take=1` | 403 | **403** | **403** | não medida |
| `/api/v1/invoices?take=1` | 403 | **403** | **403** | não medida |
| `/api/v1/prospects?take=1` | 403 | **403** | **403** | não medida |

`/api/v1/receivables` sem filtro de data devolve **400** por definição — a sonda testa
`registrationDate`, `receivingDate` e `dueDate` separadamente, e os três dão 200.

**Sete caminhos saíram de 403 para 200.** A liberação foi real.

---

## Quatro coisas que a medição revelou e que mudam o plano

### 1. A liberação NÃO é igual nas três unidades

`/api/v1/bank-accounts` responde **200 na Aricanduva** e **403 na Rio das Pedras**.
Mesmo DNS `gavioes`, resultado diferente.

Isso responde, pela medição, a pergunta 2 que foi feita à franqueadora
(*"a liberação vale para as três unidades?"*): **não automaticamente.** Foi feita chave
por chave, e uma delas ficou diferente das outras. Toda conclusão daqui para frente
precisa ser por unidade, nunca "a chave está liberada".

### 2. A Taipas não foi medida

Rodei o diagnóstico dela e ele não devolveu painel de resultado. Não é conclusão de
nada — é uma lacuna. **Precisa rodar de novo**, e é a unidade que mais importa medir,
porque é a única sem nenhum recebível importado.

### 3. O endpoint que vale R$ 252 mil por mês não é testado por ninguém

`GET /api/v1/management/aggregators/checkins/search` — a base da conferência do repasse
de Wellhub e TotalPass — **não está na sonda**. Não sabemos se abriu.

É o endpoint de maior valor do catálogo inteiro e continua sem medição.

### 4. A sonda cobre 13 de 41 caminhos, e quatro deles no caminho errado

A sonda usa `/api/v1/members`, `/api/v1/sales`, `/api/v1/employees` e
`/api/v1/membership`. Os caminhos corretos, conferidos um a um no catálogo oficial em
24/08 (`EVO_Caminhos_Conferidos_e_Pedido_2026-08-24.md`), são **`/api/v2/members`**,
**`/api/v2/sales`**, **`/api/v2/employees`** e **`/api/v3/membership`**.

Consequência direta: **o 403 de `/api/v1/employees` não prova que `/api/v2/employees`
está bloqueado.** Pode ser permissão, pode ser caminho que não existe nessa versão. O
mesmo vale ao contrário — o 200 de `/api/v1/members` não garante que a varredura de
alunos vai funcionar no caminho que o catálogo manda usar.

**A medição de hoje é confiável para nove caminhos e inconclusiva para quatro.**

---

## Um defeito de rótulo que induz a erro

Na tela, `/api/v1/entries` está rotulado **"Lançamentos financeiros"**. Está errado.
Esse endpoint é o **log de entradas da catraca** — devolve `releasesByID`,
`nameEmployee`, `idEmployee`, `entryType`, `entryAction`, `blockReason` e `idTurnstile`.

Quem olhar a tela hoje vai achar que a despesa foi liberada. Não foi: `payables`
continua 403.

---

## O que isto destrava e o que continua travado

**Destravado agora:**

- **Auditoria de liberação manual de catraca** — `entries` (200) mais
  `accessControl/turnstiles` (200). Estava desenhada e sem insumo; agora tem.
- **Preço fora da tabela** — `sales` (200) mais `membership` (200) dão venda e tabela de
  planos. Falta confirmar se o retorno de planos traz os meios de pagamento permitidos,
  que é a pergunta 3 feita à franqueadora.
- **O `evo_branch_id` de Aricanduva e Taipas** — `/api/v1/configuration` responde, então
  `/api/v1/configuration/group-branches` provavelmente também. É a fonte certa para
  substituir os palpites 14 e 13, que hoje vieram de amostragem de 50 registros — método
  que já se mostrou frágil (a amostra da Aricanduva mostrou três filiais quando a chave
  enxerga dez).

**Continua travado:**

- **`payables` — 403 nas duas unidades medidas.** É o endpoint que acabaria com a
  digitação manual de 100% da despesa. É a maior perda desta rodada.
- **`employees` — 403 no caminho v1.** Sem ele, a auditoria de venda irregular
  **aponta o desvio e o valor, mas não aponta quem vendeu**. Era exatamente o risco
  registrado em 24/08. Precisa ser retestado em `/api/v2/employees` antes de virar
  pedido novo.
- **`invoices` — 403.** Notas fiscais.
- **Check-ins de agregador — não medido.** O de maior valor.

---

## Próximo passo

Escrito e entregue: `prompt-lovable-evo-mapa-permissoes.md` (em Downloads). Ele troca a
sonda de 13 caminhos por uma de 33 — o catálogo conferido inteiro, menos os seis que
exigem um id real e não são sondáveis — com os caminhos corretos, os rótulos corrigidos,
espaçamento para respeitar os 40 req/min e retomada quando estourar os 100 segundos.

Sem isso, qualquer conversa nova com a franqueadora seria feita em cima de um mapa
incompleto e parcialmente errado. **Medir primeiro, pedir depois.**

---

## Fora do assunto, mas achado no caminho

A etiqueta de contagem da aba **CONCILIAÇÃO** — removida e conferida em 25/08 — **voltou
ao código**. No HEAD atual (`40d6103`, editado em 26/08 às 20h14 UTC) estão de volta o
import de `getBancoPendentesContagem`, o `useQuery` com `refetchInterval: 60_000` e o
pill ao lado do rótulo. Na tela aparece **"CONCILIAÇÃO 3444"**.

Não é o mesmo código de antes — a classe mudou de `bg-amber-500/15` para `bg-warning/15`
e ganhou `aria-label`. Ou seja, não foi um `revert`: foi **reescrito**. Alguma sessão do
Lovable em 26/08 reintroduziu a etiqueta e, junto, a consulta que recarrega a cada 60
segundos em toda tela para todo admin.

