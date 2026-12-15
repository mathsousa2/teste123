---
data: 2026-09-15 16:21 UTC
titulo: Decisão do Gustavo — «Distribuído a você» (o que o sócio de fato recebeu) fica para depois; o portal desta rodada mostra resultado e distribuível
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado; mockup do portal sem mudança
resumo: distribuível é o teto do que pode ser pago no mês (% × o menor entre o lucro e o caixa livre); distribuído é o que a gestão transferiu de fato — e esse segundo número entra futuramente. O desenho fica registrado para quando entrar: sócio como contraparte bancária, transferência reconhecida no extrato, destino «Distribuição de lucros» + dono na conciliação, cartão «Distribuído a você» e acumulado «A distribuir» no portal, linha por sócio em Caixa; pró-labore não é distribuição; o teto isento (LC 123 art. 14) é número do contador. Reversível: nada construído
area: finance
tipo: registro
---

- **Vocabulário fechado com o Gustavo:** *resultado* = o que o mês rendeu (DRE) · *distribuível* = o que pode ser pago (o menor entre lucro e caixa livre, nunca negativo) · *distribuído* = o que foi transferido aos sócios. O portal desta rodada mostra os dois primeiros; **o terceiro entra futuramente**.
- **Como o «distribuído» funcionará, quando entrar:** (1) sócio cadastrado como contraparte bancária (`banco_contrapartes`) — ⚠️ o `join` por `documento` não casou em 15/09, a coluna de identificação é outra, conferir; (2) a gestão decide e transfere; (3) a linha entra pelo extrato; (4) a conciliação dá destino «Distribuição de lucros» (Financiamento, DFC) e dono = sócio; (5) portal: cartão «Distribuído a você» com data, «— ainda não houve» quando não houve, e no Período/Anual o acumulado **«A distribuir»** = Σ distribuível − Σ distribuído (nome distinto de «retido», que é mês congelado); (6) em Caixa, a linha abre por sócio.
- **Duas separações que o extrato não faz sozinho:** pró-labore é Folha (INSS), não distribuição — o destino decide; e o teto **isento** de IR na distribuição (LC 123 art. 14; escrituração contábil amplia) é do contador — o M4 mostra o distribuível econômico e avisa quando passar do fiscal.
- Abertas: parcial visível ao investidor · override só sobre o resultado · provisão de 13º/férias.

⏳ Nada implementado. Nenhum commit.
