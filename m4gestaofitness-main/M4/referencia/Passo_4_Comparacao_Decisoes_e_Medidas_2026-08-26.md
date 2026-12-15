---
tipo: referencia
area: legal
---

# Passo 4 — comparar contrato com cadastro: decisões e o que a medição mudou

26/08/2026. Escrito depois de os passos 1, 2 e 3 estarem publicados.

## 1. As duas decisões do Gustavo

**A tela aponta e corrige, um campo por vez.** Não em lote. Cada divergência ganha um botão
que grava no cadastro e deixa registrado de onde o valor veio.

**Os cinco campos sem contraparte só aparecem escritos na tela.** Índice de reajuste, dia de
vencimento, locador, endereço e matrícula aparecem como *"o cadastro do Finance não guarda
esse dado"*. Nada muda no Finance, nada é salvo. O dado continua morando no M4 Legal, com a
citação. A alternativa — abrir lugar para o índice e o vencimento, que são os dois com
consequência em dinheiro — fica anotada para quando houver mais contratos mostrando que
precisa.

## 2. O passo 4 virou duas builds, e o motivo é técnico

A comparação (só olha) e a correção (escreve) foram separadas depois de três achados na
leitura do código:

**`saveExtra` reescreve o `meta` inteiro.** O `ExtraDialog` monta `meta` do zero a cada
gravação (`const meta: Record<string, unknown> = {};`), então chaves que o formulário não
conhece são perdidas. Corrigir um cadastro por essa função apagaria o `meta.steps` do
ESTACIONAMENTO — as três faixas de escalonamento — em silêncio. A correção precisa de um
UPDATE direcionado, só nas colunas que ela corrige.

**Corrigir o início sozinho quebra o prazo.** O cadastro guarda **início e fim**, não início e
duração. Mover o início do ACADEMIA de Out/2024 para Nov/2024 deixando o fim em Set/2029
transforma 60 meses em 59. A correção de vigência move as duas pontas juntas, e por isso exige
que `inicio_vigencia` **e** `prazo_meses` estejam conferidos.

**`extras` não tem histórico.** Só `updated_at` e `updated_by` — quem e quando, nunca o quê.
Um UPDATE sobrescreve sem deixar rastro. O único parente é `lease_adjustments`, que cobre só
mudança de valor de locação, guarda o valor **novo** (não o antigo) e está vazia.

## 3. A armadilha que quase entrou no desenho: mês 0-indexed

**Todo mês no M4 Finance é 0-indexed. Janeiro é `0`, dezembro é `11`.** Não é convenção de um
lugar só:

| coluna | garantia |
|---|---|
| `extras.start_month` / `end_month` | `CHECK (>= 0 AND <= 11)` |
| `extras.meta.steps[].month` | índice do array no formulário |
| `lease_adjustments.effective_month` | zod `.min(0).max(11)` |
| `resultado_congelado.mes` | `CHECK` |
| `divida_congelada.mes` | constraint chamada `divida_congelada_mes_0_indexed` |
| `monthly_entries.month` · `banco_conciliacoes.competencia_mes` · `rescisao_itens.month` | `CHECK` |

**Nenhuma tabela foge.** A única fronteira é entre **coluna de mês** (0-indexed) e **coluna de
data** (`YYYY-MM-DD`, mês 1-indexed no texto), e ela está sinalizada em comentário nos dois
arquivos que a cruzam.

Consequência direta: `resultado_congelado` com `ano=2026, mes=5` é **junho/2026**, não maio.
Junho está fechado para RDP, ARI e TAI; julho em diante, aberto. Nenhum dos meses que a
correção do ACADEMIA tocaria está fechado.

E não existe helper único — `MONTHS_FULL` é a constante, mas o par `y*12+m` / `Math.floor(ym/12)`
está copiado à mão em seis lugares só de `cadastros.tsx`. O `comparacao.ts` da build 16 nasce
com ele escrito uma vez.

## 4. O vínculo é sólido

`legal_contratos.extra_id` é **uuid com FK de verdade** (`REFERENCES extras(id) ON DELETE SET
NULL`), não casamento por texto. A coluna "CADASTRO" da lista é o `extras.label` buscado pelo
uuid. `fichaDoContrato` lê o `extra_id` e **descarta** — a build 16 passa a devolvê-lo.

## 5. As divergências reais do ACADEMIA

O leitor já normalizou: `valor_num = 38000`, `valor_data = 2024-11-11`, `valor_num = 60`. A
comparação é aritmética, não interpretação de texto.

| | contrato | cadastro | veredito |
|---|---|---|---|
| aluguel mensal | R$ 38.000,00 | R$ 38.000,00 | **confere** |
| início | 11/11/2024 → Nov/2024 | `start_month: 9` → Out/2024 | **diverge** |
| prazo | 60 meses | Out/2024 → Set/2029 = 60 | **confere** |

O cadastro está deslocado **um mês para trás nas duas pontas**. A duração está certa.

**Dinheiro:** R$ 38.000 lançados a mais em outubro/2024 (mês que o contrato não previa) e
R$ 38.000 a mais na carência de maio a julho/2025 (lançado 38.000 quando o aditivo mandava
12.000, 30.000 e 34.000) = **R$ 76.000 até hoje**. E vão **faltar** R$ 38.000 em outubro/2029.

No `notes` desse cadastro está escrito, pelo Gustavo: *"confirmar mes"*.

## 6. O que a comparação campo a campo NÃO enxerga — e é metade do dinheiro

**O aluguel confere.** R$ 38.000 dos dois lados, e a tela vai pintar de verde. Metade dos
R$ 76.000 está exatamente nessa linha, porque **carência é calendário e o campo é um número**.

Por isso o aviso entrou como item da build, não como rodapé:

> Esta comparação olha três números: o valor mensal, o mês de início e a quantidade de meses.
> Ela não olha carência, escalonamento nem reajuste. Um cadastro pode ter o valor certo e o
> calendário errado, e esta tela vai dizer que confere.

O escalonamento é o passo 5 (cadeia de aditivos), e ele subiu de prioridade.

## 7. Duas notas do motor do DRE que importam para a correção

**`row_id` soma.** Em `extrasByRowForMonth`, para `locacao`, `investimento`, `financiamento` e
`iptu`: `totals[e.row_id] = (totals[e.row_id] || 0) + value`. ACADEMIA e ESTACIONAMENTO têm o
mesmo `row_id = 'aluguel'` e o mesmo `unit_id = 'rdp'` — a linha Aluguel do RDP **já é** a soma
das duas. Uma correção que criasse linha nova em vez de editar a existente viraria R$ 86.000.
`kind = 'fixa'` é a exceção: não soma, vence a vigência de início mais recente.

**`effectiveMonthlyValue` ignora `lease_adjustments`.** Numa locação com `meta.steps`, o valor
sai sempre do degrau mais recente e nunca olha `monthly_value` — então um reajuste registrado
**não muda nada** no DRE. E, numa locação sem steps, mudar `monthly_value` é **retroativo**:
recalcula todos os meses, inclusive fechados.

## 8. A tabela de registro das correções — criada em 26/08

`public.legal_correcoes`, do lado do Legal, porque é o Legal que afirma a mudança:

```
id · contrato_id → legal_contratos · extra_id → extras (ON DELETE SET NULL)
extra_label (cópia congelada) · unit_id · alvo ('aluguel' | 'vigencia')
antes jsonb · depois jsonb · justificativa jsonb
aplicado_em · aplicado_por · desfeito_em · desfeito_por
```

Com a regra do módulo escrita como constraint, via
`public.legal_justificativa_ok(jsonb) IMMUTABLE`:

```
legal_correcoes_citacao_ck  — justificativa é array não-vazio, cada item tem `campo` e
                              `trecho` com pelo menos 12 caracteres
legal_correcoes_alvo_ck     — alvo in ('aluguel','vigencia')
legal_correcoes_desfeito_ck — desfeito_em e desfeito_por existem juntos ou nenhum
legal_correcoes_mudou_ck    — antes ≠ depois
```

RLS ligada, política `legal_correcoes_admin` idêntica à de `legal_campos` e `legal_contratos`.

Testado: uma justificativa com trecho de 11 caracteres foi **recusada** pelo Postgres; uma com
duas citações reais do contrato foi aceita; a linha de teste foi apagada. **Sem citação, não
grava** — a regra do módulo continua no banco, não na tela.

