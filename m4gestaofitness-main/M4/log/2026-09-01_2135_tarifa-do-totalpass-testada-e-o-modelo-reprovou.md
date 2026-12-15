---
data: 2026-09-01T21:35:00Z
titulo: Julho coletado e a tarifa do TotalPass testada — o modelo erra 3,3% onde dá para conferir, então acertar 0,3% no TotalPass e sorte, nao confirmacao
estado: MEDIÇÃO EM PRODUÇÃO
---

Gustavo informou: **TotalPass, plano TP1+ (o das nossas unidades): R$ 11,10 por check-in, teto de
13.** E mandou começar a coleta.

#### Por que julho, e não agosto

**Julho é o único mês em que conhecemos os DOIS pagamentos** — Wellhub R$ 130.087,82 (TED 17/08) e
TotalPass R$ 133.511,46 (PIX 20/08). Coletar julho transforma a tarifa nova em **teste contra
número real**, em vez de previsão que só se confirma em 20/09.

**Julho/2026 da Rio das Pedras coletado:** 26.183 de 26.185 declarados — Wellhub 13.232,
TotalPass 12.951, 3 chamadas. ⚠️ **Outra vez −2, com a mesma assinatura:** a primeira chamada
mostrou *"2 repetidas descartadas"*. Confirma o mecanismo já registrado — repetir e pular são o
mesmo defeito.

#### O teste, e ele reprovou o método

| | Wellhub | TotalPass |
|---|---|---|
| Tarifa | R$ 11,03 | R$ 11,10 |
| Check-ins capados em 13 | 12.184 | 11.993 |
| **Previsto pelo modelo** | **R$ 134.389,52** | **R$ 133.122,30** |
| **Pago de verdade** | **R$ 130.087,82** | **R$ 133.511,46** |
| Diferença | **+R$ 4.301,70 (3,3%)** | **−R$ 389,16 (0,3%)** |

⭐⭐ **O TotalPass "bateu" em 0,3%. E não vale nada como confirmação.** O mesmo modelo, aplicado ao
Wellhub — onde a resposta é conhecida e auditada — **erra 3,3% e para cima**.

> **Um método com 3,3% de erro conhecido acertando 0,3% num caso sem gabarito é sorte, não
> validação.** Se eu tivesse rodado só o TotalPass, teria anunciado que a tarifa confere.

#### Onde o modelo erra, medido no relatório da Wellhub de agosto

O relatório de agosto diz, linha a linha: **13.136 linhas, 11.933 pagas, 1.203 a zero**, das quais
**279 são "Visita experimental"**. Logo **924 foram cortadas por teto**.

Aplicando ao EVO o teto sobre **dias distintos por aluno** (não sobre check-ins), agosto dá
**12.285 pagáveis de 13.214** — ou seja, **929 cortados por teto**, contra os 924 do relatório.

⭐ **O mecanismo está quase inteiro identificado:** conta-se **um por aluno por dia**, com teto de
13 dias, e as visitas experimentais são grátis por fora. Restam **~5 casos** de folga e as 279
experimentais, que o EVO não marca.

⚠️ **Mas "quase" não serve para dinheiro.** Modelar isso para o TotalPass seria escolher regras por
semelhança com outra empresa.

#### ⭐ A conclusão, e ela muda o pedido

**Para a Wellhub não é preciso modelo nenhum.** O relatório declara o valor, reconcilia ao centavo
com o extrato em 7 meses, e o EVO bate com ele dia a dia. **A auditoria é conferência, não cálculo.**

**Para o TotalPass, sem o portal, qualquer número é modelo** — e o modelo erra 3,3% onde dá para
medir. **O que falta não é a tarifa: é o relatório.**

> ⏳ **O pedido para o Gustavo mudou de "qual é o valor por check-in" para "consegue acesso ao
> relatório mensal do portal do TotalPass, equivalente ao da Wellhub?".** Com ele, a auditoria do
> TotalPass fica igual à da Wellhub: exata, e não estimada.

⚠️ **E fica registrado um sinal que ninguém explicou:** **nenhum dos sete repasses do TotalPass
divide certo por R$ 11,10** (fev a ago: 9.333,64 · 9.501,55 · 10.318,94 · 11.653,97 · 11.589,98 ·
10.457,81 · 12.028,06 check-ins implícitos — nenhum inteiro). Os da Wellhub dividem exato:
R$ 131.620,99 ÷ 11,03 = **11.933,00** cravado. **Ou a tarifa do TotalPass não é uniforme, ou o
repasse embute outra coisa.**

#### Fica aberto

- ⏳ **Acesso ao relatório do portal do TotalPass** — virou o pedido principal desta frente.
- ⏳ Continuar a coleta: os outros meses da RDP, e depois ARI e TAI.
- ⏳ As 279 visitas experimentais não são identificáveis no EVO; só o relatório as separa.
- ⏳ Tudo o que o mapa das sete auditorias já lista.
