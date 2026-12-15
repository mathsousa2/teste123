---
tipo: referencia
area: evo
---

# EVO — segunda rodada de liberação, medida

**28/08/2026.** Sonda de 33 caminhos rodada nas três chaves logo depois do aviso do TI.
Comparação linha a linha com a medição de 27/08
(`EVO_Mapa_Tres_Unidades_2026-08-27.md`).

## O placar

| Unidade | 27/08 | agora |
|---|---|---|
| Rio das Pedras | 21 de 34 | **24 de 34** |
| Aricanduva | 21 de 34 | **23 de 34** |
| **Taipas** | **4 de 34** | **23 de 34** |

**A Taipas foi de 4 para 23.** O que estava faltando nela foi corrigido.

## O que abriu

| Caminho | Antes | Agora | Por que importa |
|---|---|---|---|
| `/api/v1/payables` | 403 nas três | **200 em RDP e ARI** | **Acaba com a digitação manual de 100% da despesa** |
| `/api/v2/employees` | 403 nas três | **200 nas três** | Dá nome ao consultor da venda |
| `/api/v1/voucher` | 403 nas três | **200 em RDP e TAI** | As campanhas que explicam desconto fora de tabela |
| tudo o mais da Taipas | 403 | **200** | `checkins`, `entries`, `members`, `sales`, `membership`, `configuration`… |

E o principal continua de pé nas três: **`/api/v1/management/aggregators/checkins/search`
responde 200 em Rio das Pedras, Aricanduva e Taipas.**

## Ainda bloqueado — agora só cinco, e iguais nas três

| Caminho | O que se perde |
|---|---|
| `/api/v3/membermembership` | **Qual plano cada aluno tem** — sem isso não se confere preço contra tabela |
| `/api/v1/sales/sales-items` | Itens da venda |
| `/api/v1/employees/permissions` | Catálogo de perfis de acesso |
| `/api/v2/invoices/get-invoices` | Notas fiscais |
| `/api/v1/service` | Catálogo de serviços |

De oito bloqueados, sobraram cinco. **O `membermembership` é de longe o mais valioso dos
que restam** — é o que liga aluno a plano.

## O padrão de desigualdade continua, e agora fica óbvio

Cada unidade ficou sem um caminho diferente:

| Caminho | RDP | ARI | TAI |
|---|---|---|---|
| `/api/v1/bank-accounts` | **403** | 200 | 200 |
| `/api/v1/voucher` | 200 | **403** | 200 |
| `/api/v1/payables` | 200 | 200 | **403** |

Três assimetrias, uma por unidade, cada uma num caminho distinto. Isso confirma o que a
mensagem de 27/08 já apontava com o caso do `bank-accounts`: **a liberação é feita item a
item, chave por chave, e escapa uma aqui e ali.** Não é aleatório da API — é o processo.

Vale voltar ao TI com essa tabela: são três cliques, não um pedido novo.

## Não é permissão — não pedir

| Caminho | Retorno | Leitura |
|---|---|---|
| `/api/v1/receivables/receivables-conciliation` | **500** nas três | Erro do servidor do EVO |
| `/api/v1/receivables/debtors` | 200 em RDP, **500** em ARI e TAI | Instabilidade — já deu 200 e 500 na mesma chave |
| `/api/v1/members/latest-transfer` | **404** nas três | O caminho não existe assim |
| `/api/v2/management/not-renewed` | **400** nas três | Responde, quer parâmetro |
| `/api/v1/receivables` | **400** nas três | Esperado — quer filtro de data |

O `debtors` dando 200 numa chave e 500 em duas outras, no mesmo minuto, fecha a leitura:
é instabilidade do servidor, não permissão.

## O que isto destrava agora

1. **Despesa** — saiu de "travada num endpoint" para viável em duas unidades. É a única
   auditoria da lista que devolve **tempo**, não informação: hoje 100% da despesa é
   digitada à mão, linha por linha, todo mês.
2. **Comercial** — com `voucher` e `employees`, o desvio passa a ter **explicação**
   (campanha) e **dono** (consultor). Faltava exatamente isso. Só o vínculo aluno–plano
   (`membermembership`) continua fora.
3. **Agregadores** — os check-ins respondem nas três unidades. Somado à carga histórica
   de 27/08, a auditoria de R$ 252 mil/mês tem os dois lados pela primeira vez.
4. **A Taipas entra inteira.** Ontem ela já tinha ganhado 13.084 recebíveis pela carga
   histórica; hoje ganhou o resto da API.

## Próximo passo

Ler uma página de `aggregators/checkins/search` e ver se ela devolve identificador de
usuário e plano por check-in. É o teste que decide se a conta de repasse fecha exata
(soma por usuário do mínimo entre check-ins do mês e teto do plano) ou se fica em média.
Continua sendo o teste mais barato e mais valioso da lista.

