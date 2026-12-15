---
data: 2026-09-02T00:15:00Z
titulo: O que o DRE e o motor de auditoria precisam — e tres achados no banco que mudam a ordem do trabalho
estado: LEVANTAMENTO NO BANCO; nenhum codigo, nenhuma build
---

Gustavo nomeou os dois motivos de toda a conciliação: **automatizar/semi-automatizar o DRE** e ter
um **motor de auditoria por período**. Parte dele: arrumar os endpoints (já solicitado). Parte
minha: entender o que ele precisa e desenhar junto.

Antes de desenhar, fui olhar o que já existe no banco. **O levantamento mudou a minha resposta.**

#### ⭐ O DRE já existe, e a semi-automação já está no schema — nunca foi usada

`monthly_entries`: **66 linhas**, plano de contas fixo por `row_id` texto (~48 contas:
`salarios`, `energia`, `royalties`, `gympass`, `totalpass`, `vendas`, `taxas`, `darf`, `fgts`…),
mais linhas de KPI (`kpi_ativos`, `kpi_checkins_gp`, `kpi_checkins_tp`, `kpi_inadimplentes`).
`custom_rows` (2 linhas) permite conta nova. `resultado_congelado` (9 linhas) fecha o mês.

**A tabela já tem as colunas `origem`, `origem_ref`, `valor_origem` e `ajuste_motivo`.**
⭐ **O gancho da semi-automação foi desenhado e está vazio: `origem` é nulo nas 66 linhas.**

Preenchimento real: **só maio/2026 da RDP está completo (51 linhas)**. Junho da RDP tem 5.
ARI e TAI têm 5 cada, e são só KPI. **Não existe DRE fechado das três unidades em nenhum mês.**

#### ⭐ A prova de que o DRE já pede exatamente o número que a auditoria produz

Linha `gympass` de **maio/2026** da RDP = **R$ 129.867,22**.

- É **exatamente** o crédito TED do CNPJ 15.664.649/0001-84 de **15/06**.
- É **exatamente** 11.774 × R$ 11,03 — divisão inteira, sem sobra.

⭐ **Ou seja: o DRE já está em competência para agregador** — a linha de maio carrega a produção
de maio, que virou dinheiro em junho. **Então a linha `gympass` de agosto é R$ 131.620,99**, o
número que medi hoje no relatório. Semi-automação de uma linha, com o dado que já está na mão.

⚠️ **E já aparece uma divergência dentro do próprio DRE:** `kpi_checkins_gp` de maio foi digitado
como **11.698**, mas o valor pago corresponde a **11.774**. **Setenta e seis check-ins de
diferença entre dois números digitados na mesma ficha.** Duas fontes diferentes, nenhuma anotada.

#### 🔴 Achado 1 — Taipas: a conta conectada não é onde o dinheiro cai

As três contas conectadas são **Santander**. Mas o EVO diz, em cada recebível, para qual banco ele
foi (agosto/2026):

| unidade | banco no EVO | valor | adquirente |
|---|---|---|---|
| RDP | Santander | R$ 215.845,33 | Getnet |
| ARI | Santander R$ 122.214,46 + **Itaú R$ 9.007,03** | R$ 133.059,49 | Getnet |
| **TAI** | **Bradesco R$ 179.788,70** | R$ 180.011,03 | **Rede** |

E o extrato conectado confirma: **Taipas recebeu R$ 90.923,38 em agosto contra R$ 180.011,03 de
recebíveis.** Todos os seis meses de março a agosto dão negativo na Taipas, entre −R$ 89 mil e
−R$ 163 mil.

> 🔴 **Não dá para montar DRE nem auditoria da Taipas hoje: cerca de metade do dinheiro dela não
> passa pela conta que lemos.** Casa com o Wellhub, que também não aparece em ARI nem TAI.
> **Isso não é endpoint. É conexão bancária que falta.**

#### 🔴 Achado 2 — 97,7% da receita é cartão, então extrato nunca vai bater com recebível

Agosto, as três unidades: **R$ 516.936,02 de R$ 529.143,85 em cartão** (crédito e débito).

O banco **nunca** vê um recebível. Vê a **liquidação do adquirente** — agregada, líquida de taxa,
dias depois, e com adquirente diferente por unidade (Getnet na RDP e ARI, Rede na TAI).

⭐ **Consequência de desenho:** a conciliação recebível↔extrato **não é um-para-um e nunca vai
ser.** É lote de adquirente contra lote. **É por isso que `banco_conciliacoes` tem 0 linhas** — a
regra que estava desenhada não é a regra que o mundo tem.

E: **a receita por competência sai do `evo_deposit_dump`, não do extrato.** O extrato serve para
provar que o dinheiro chegou, não para dizer quanto se ganhou.

#### 🔴 Achado 3 — as transferências internas continuam sem marca

`banco_transacoes`: **11.721 lançamentos** válidos, **R$ 13.547.537,44 em débito** e
**R$ 13.523.401,44 em crédito**, de 01/09/2025 a 01/09/2026.

**`transferencia_interna` é verdadeiro em 0 linhas. `contraparte_transacao_id` é nulo em 11.721.**

⚠️ As 109 transferências já identificadas somam **R$ 1.293.733,55**. Qualquer DRE automático
montado hoje infla receita **e** despesa em mais de um milhão. **Está inteiro na nossa mão, não
depende de API nem de terceiro.**

#### O que já temos, e é mais do que eu disse ontem

| tabela | linhas | cobertura |
|---|---|---|
| `evo_deposit_dump` (recebíveis) | **37.301** | **as três unidades**, jan/fev a ago/2026, todos com `receiving_date` |
| `banco_transacoes` | 11.721 | as três, 12 meses — **só Santander** |
| `evo_sales_dump` | 3.182 | |
| `evo_venda_dump` + itens | 1.736 | só RDP, jul/ago |
| `evo_checkin_dump` | 51.992 | **só RDP**, jul/ago |
| `evo_plano_dump` | 21 | catálogo versionado |
| `monthly_entries` (DRE) | 66 | só maio/RDP completo |
| `banco_conciliacoes` | **0** | |

⚠️ **`evo_deposit_dump` só tem um `status` distinto** — são os recebidos. **Não há inadimplência
nem a vencer**, então a linha `kpi_inadimplentes` do DRE não tem fonte hoje.

#### O desenho proposto — as duas coisas são diferentes e se encontram num ponto

- **DRE = classificar.** Toda linha do extrato cai em uma conta. Pergunta: *para onde foi o dinheiro?*
- **Motor = confrontar.** Duas fontes independentes do mesmo fato; a diferença é o achado.
  Pergunta: *as duas fontes concordam?*

⭐ **Elas não são paralelas: o motor é quem produz o número que a linha do DRE precisa.**
`gympass` de agosto = R$ 131.620,99 é literalmente a saída da regra de repasse.

**Uma regra do motor tem seis campos:** período · escopo (unidade) · lado A · lado B · tolerância ·
veredito com os itens da diferença.

Regras que **já rodaram à mão** hoje: repasse do agregador (três lados: EVO × relatório × extrato)
e preço praticado vs tabela (628 contratos abaixo, R$ 9.859/mês).
Regras **desenhadas e vazias**: venda→recebível, recebível→lote do adquirente, transferência interna.

#### ⭐ A peça que falta e que os dois precisam: cobertura por período

Hoje a prova de completude vive **dentro** de cada coletor e some depois de rodar. Precisa virar
tabela: **para cada fonte × unidade × período — temos? como sabemos?**

> ⭐ **Uma regra que roda com metade do dado não devolve "não fecha". Devolve "fecha" errado.**
> Aconteceu três vezes hoje: a coluna errada no preço, o número errado na completude, e o corte
> silencioso de 1.000 linhas do PostgREST.

#### ⚠️ Onde eu discordo da ordem proposta

Gustavo disse: *"minha parte: arrumar os endpoints, já solicitei"*. **Correto para o motor de
auditoria — e errado para o DRE.**

Para o DRE o gargalo não é endpoint. É, nesta ordem: **conectar Bradesco da Taipas e Itaú da
Aricanduva**, **marcar as transferências internas** e **classificar o extrato**. Nenhuma das três
depende do EVO nem de terceiro, e as três estão paradas.

#### Fica aberto — perguntas feitas ao Gustavo

- ⏳ **Regime do DRE**: competência ou caixa? (a linha `gympass` de maio sugere competência,
  mas quero a confirmação dele, não a minha leitura).
- ⏳ **Onde está o DRE de verdade** — no `monthly_entries`, na planilha do contador, ou não existe
  fechado? Se existe fora, **lemos em vez de reinventar plano de contas**.
- ⏳ **Ordem**: começar pelo banco (conexões + transferências + classificação) ou pelo motor com o
  que já temos.
