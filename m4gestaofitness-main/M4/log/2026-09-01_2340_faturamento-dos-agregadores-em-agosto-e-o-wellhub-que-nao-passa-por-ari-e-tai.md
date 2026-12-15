---
data: 2026-09-01T23:40:00Z
titulo: Faturamento dos agregadores em agosto — e o Wellhub que nunca passou pelas contas de ARI e Taipas
estado: MEDIÇÃO NO BANCO; duas medições novas de erro do método, uma lacuna nova
---

Pergunta do Gustavo: **"qual foi o faturamento de wellhub e totalpass das unidades em agosto?"**

Respondida com consulta ao banco (`evo_checkin_dump` e `banco_transacoes`), não de memória.

#### ⭐ A pergunta tem duas respostas e elas são meses diferentes

O crédito que cai no dia 15 (Wellhub) e no dia 20 (TotalPass) é **a produção do mês anterior** —
provado pelo relatório Wellhub de julho, R$ 130.087,82, que caiu em **17/08**.

| | produção de agosto (cai em setembro) | caixa de agosto (produção de julho) |
|---|---|---|
| RDP Wellhub | **R$ 131.620,99** medido no relatório | R$ 130.087,82 (17/08) |
| RDP TotalPass | ~R$ 131.000 estimado | R$ 133.511,46 (20/08) |
| ARI TotalPass | não medido | R$ 55.338,30 (20/08) |
| TAI TotalPass | não medido | R$ 22.357,56 (20/08) |
| ARI/TAI Wellhub | 🔴 não passa pelas contas conectadas | 🔴 idem |

**Caixa total de agosto, medido no extrato: R$ 341.295,14.**

#### ⭐ O método do teto foi medido contra a verdade duas vezes

Método: `sum(least(check-ins do usuário no mês, 13)) × tarifa`.

| mês | método | pago de verdade | erro |
|---|---|---|---|
| Wellhub jul | R$ 134.389,52 (12.184 no teto) | R$ 130.087,82 | **+3,31%** |
| Wellhub ago | R$ 135.525,61 (12.287 no teto) | R$ 131.620,99 | **+2,97%** |
| TotalPass jul | R$ 133.122,30 (11.993 no teto) | R$ 133.511,46 | **−0,29%** |

⭐ **O viés do método é para cima, ~3%** — ele não conhece as visitas de tarifa zero (no
relatório Wellhub de agosto foram 1.203, das quais 279 "Visita experimental").

⚠️ **E é exatamente por isso que o TotalPass não fecha.** Se a tarifa fosse mesmo R$ 11,10 com
teto 13, o método deveria **superestimar** o TotalPass em ~3% como superestima o Wellhub, e o
pagamento de julho deveria ter sido em torno de **R$ 129 mil**. Foi **R$ 133.511,46**. A tarifa
implícita, dividindo o pago pelos check-ins dentro do teto, dá **R$ 11,13** — e se o TotalPass
tiver visitas gratuitas como o Wellhub tem, a tarifa real sobe para perto de **R$ 11,47**.

> ⭐ **Fica registrado que o R$ 11,10 com teto 13 não reproduz nenhum pagamento real do
> TotalPass.** O acerto de 0,3% em julho era coincidência, como eu já suspeitava — agora tem
> duas medições do viés do método provando que era.

**A estimativa de agosto do TotalPass da RDP não usa a tarifa.** Usa proporção sobre um
pagamento real: R$ 133.511,46 × (11.770 ÷ 11.993) = **R$ 131.029**.

#### 🔴 O Wellhub não passa pelas contas de Aricanduva e Taipas — doze meses, zero crédito

Consulta em toda a série (`complemento like '%15664649%'`):

- **RDP: 12 créditos, de 15/09/2025 a 17/08/2026, somando R$ 1.580.378,40.** Um por mês, sem falha.
- **ARI: zero. TAI: zero.**

As três contas de movimento estão conectadas e têm lançamento desde 01/09/2025 (RDP 5.545,
ARI 3.668, TAI 2.456) — **não é falta de importação da conta**, é o dinheiro que não passa por ali.

Casa com a pendência já aberta de **centralizar a conta de recebimento do Wellhub na ARI (Itaú) e
na TAI (Bradesco)**. ⚠️ Mas eu não posso afirmar daqui qual das duas coisas é: se o Wellhub das
duas unidades cai em conta que não lemos, ou se as duas unidades não têm Wellhub. **São
conclusões muito diferentes e a pergunta é de uma linha.**

#### O que está coletado, e é pouco

`evo_checkin_dump` tem **só a RDP, só julho e agosto**:

| | jul | ago |
|---|---|---|
| Wellhub | 13.232 | 13.216 |
| TotalPass | 12.951 | 12.593 |

**ARI e TAI não têm um único check-in importado.** Por isso não existe estimativa de produção
para elas — e por isso o único número de agosto que eu sei com certeza é o do relatório Wellhub
da RDP.

#### Fica aberto

- ⏳ 🔴 **Perguntar onde cai o Wellhub da ARI e da Taipas** — ou se elas têm Wellhub.
- ⏳ **Relatório do portal TotalPass.** Sem ele a tarifa continua sendo palpite, e são ~R$ 211 mil
  por mês nas três unidades passando sem conferência.
- ⏳ Importar check-ins de ARI e TAI — bloqueado pela dúvida da cota (ver a tela de Consumo).
- ⏳ Conferir em 15/09 se o Wellhub da RDP cai **R$ 131.620,99**. É a previsão que já está feita.
