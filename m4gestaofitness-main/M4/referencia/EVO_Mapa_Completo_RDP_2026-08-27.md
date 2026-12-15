---
tipo: referencia
area: evo
---

# EVO — mapa completo da chave da Rio das Pedras (27/08, 13h09)

Medido com a sonda nova de 33 caminhos, commit `1338967`, no preview.
Substitui a medição parcial de 13 caminhos registrada em
`EVO_Permissoes_Medidas_2026-08-27.md` — **aquela tinha quatro caminhos na versão
errada e não testava o endpoint mais valioso.**

**20 de 34 caminhos respondem.**

---

## O achado que muda o plano

### `/api/v1/management/aggregators/checkins/search` → **200**

O endpoint de check-ins por agregador **está aberto**. É a base da conferência dos
**R$ 252 mil por mês** repassados a Wellhub e TotalPass — o item que o Gustavo chamou de
principal e que estava sem insumo desde 20/08.

Com ele mais os R$ 11,10 (GymPass) e R$ 11,71 (TotalPass) por check-in deduzidos em
`Auditoria_Escopo_e_Medicoes_2026-08-24.md`, a auditoria de repasse sai do papel.

Lembrete de escala, de `EVO_Caminhos_Conferidos_e_Pedido_2026-08-24.md`: `take` máximo
**50**, e junho teve 11.698 check-ins de GymPass só na Rio das Pedras — **~234
requisições para um agregador, num mês**. É o caso que sozinho justifica o worker.

---

## O mapa

### Respondem (20)

| Caminho | Para quê |
|---|---|
| `/api/v1/management/aggregators/checkins/search` | **Check-ins por agregador** |
| `/api/v3/membership` | Tabela de planos |
| `/api/v1/membership/category` | Categorias de plano |
| `/api/v2/members` | Base de alunos |
| `/api/v2/members/active-members` | Alunos ativos (XML) |
| `/api/v1/members/services` | Serviços e extras por aluno |
| `/api/v2/sales` | Vendas |
| `/api/v1/sales/by-session-id` | Venda por sessão de pagamento |
| `/api/v1/costcenter` | Centro de custo |
| `/api/v1/revenuecenter` | Centro de receita |
| `/api/v1/entries` | **Log de entradas da catraca** |
| `/api/v2/accessControl/turnstiles` | Catracas cadastradas |
| `/api/v1/product` | Catálogo de produtos |
| `/api/v1/partnership` | Convênios |
| `/api/v1/configuration` | Configuração da filial |
| `/api/v1/configuration/group-branches` | **Filiais do grupo** |
| `/api/v2/configuration/gateway` | Meios de pagamento aceitos |
| `/api/v1/configuration/card-flags` | Bandeiras de cartão |
| `/api/v1/configuration/card-translation` | Tradução dos códigos do gateway |
| `/api/v2/management/activeclients` | Alunos ativos |

### Bloqueados — 403 (9)

| Caminho | O que se perde |
|---|---|
| `/api/v1/payables` | **A despesa.** Continua 100% digitada à mão |
| `/api/v2/employees` | **O consultor da venda.** Aponta o desvio, não quem vendeu |
| `/api/v1/employees/permissions` | Catálogo de perfis |
| `/api/v3/membermembership` | **Qual plano cada aluno tem** |
| `/api/v1/sales/sales-items` | Itens da venda |
| `/api/v1/voucher` | Campanhas — o que explicaria os 94 recebíveis fora de tabela |
| `/api/v1/service` | Catálogo de serviços |
| `/api/v1/bank-accounts` | Contas bancárias |
| `/api/v2/invoices/get-invoices` | Notas fiscais |

### Outros códigos (5)

| Caminho | Código | Leitura |
|---|---|---|
| `/api/v1/receivables` | 400 | Esperado — quer filtro de data |
| `/api/v2/management/not-renewed` | 400 | Responde, quer parâmetro |
| `/api/v1/members/latest-transfer` | 404 | Caminho não existe assim |
| `/api/v1/receivables/debtors` | **500** | Erro do servidor do EVO, não permissão |
| `/api/v1/receivables/receivables-conciliation` | **500** | Idem |

Os dois 500 merecem nota: **não são bloqueio**. O servidor aceitou a credencial e
quebrou. Vale sondar de novo antes de pedir qualquer coisa à franqueadora sobre eles.

---

## O caminho de v1 para v2 mudou a conclusão

A medição anterior sondava `/api/v1/employees` e deu 403; eu registrei que aquilo era
**inconclusivo**, porque o caminho do catálogo é `/api/v2/employees`. Agora foi medido no
caminho certo: **`/api/v2/employees` também dá 403.** A dúvida fechou — é permissão
mesmo, não caminho errado.

No sentido inverso: `/api/v3/membership` responde (a sonda velha testava
`/api/v1/membership`), e `/api/v3/membermembership` **não** responde. Ou seja, temos a
**tabela de planos** mas não **qual plano cada aluno tem** — meia auditoria de preço.

---

## Um defeito da sonda nova, achado na primeira rodada

`group-branches` respondeu 200 e devolveu **cinco filiais**. O painel mostra:

```
sem id — sem nome   (×5)
salvo: 54 · o EVO diz: sem id · sem id · sem id · sem id · sem id
O id salvo não aparece na lista do EVO.
```

O `filiaisDoCorpo` procura `idBranch`/`id`/`branchId` e `name`/`branchName`/`nome`, e o
EVO devolve com outros nomes. **Os cinco objetos chegaram e nenhum campo foi
reconhecido.**

**O aviso vermelho é falso.** Ele afirma que o id 54 não está na lista do EVO — não
está afirmando nada, a lista não foi lida. É a mesma família do `?? contas[0]` e do
`EVO_BRANCH_MAP`: dar um sinal plausível quando na verdade falhou.

Correção pedida em `prompt-lovable-evo-filiais-parse.md` (Downloads): mostrar o corpo
cru num `<details>`, ampliar o reconhecimento de campos com busca insensível a
maiúsculas, e **separar "não deu para ler" de "não bate"** — três estados, só um deles
aviso.

**Corrigir isso antes de medir Aricanduva e Taipas**, porque é justamente nelas que o
id de filial é palpite (14 e 13) e o comparativo precisa ser confiável.

---

## Estado por unidade

| Unidade | Sonda de 33 caminhos |
|---|---|
| Rio das Pedras | **medida** — 20 de 34 |
| Aricanduva | falta |
| Taipas | falta |

Não presuma que o mapa é igual: na sonda antiga, `/api/v1/bank-accounts` respondeu
**200 na Aricanduva e 403 na Rio das Pedras**. A liberação foi feita chave por chave.

---

## O que fazer com isto

1. Corrigir a leitura das filiais (prompt entregue).
2. Medir Aricanduva e Taipas.
3. **Voltar à franqueadora com uma lista curta e específica** — não "o perfil completo",
   que já foi dado. São nove caminhos, e três deles carregam quase todo o valor
   restante: `payables` (acaba com a digitação da despesa), `employees` (dá nome ao
   consultor) e `membermembership` (liga o aluno ao plano). Vale conferir antes se os
   dois **500** não são só instabilidade.
4. Começar a auditoria de repasse dos agregadores — o insumo chegou.

