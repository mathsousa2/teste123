---
data: 2026-09-15 15:04 UTC
titulo: O débito que o EVO não vê é recepção, não conta — R$ 2.451 bruto em agosto (RDP), diárias de R$ 40 em 72 %; parte digitada como crédito (provado), parte fora do EVO (provado), 37 diárias que só a Getnet decide; e o dump para antes do fim do mês
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado; só SELECT no banco (eu e três céticos de workflow, 74 consultas); nenhuma migration; nada tocado em src/
resumo: o banco recebe mais débito GETNET do que o EVO conhece em TODOS os meses de mar–set (RDP 16–35 %, ARI 8–42 %, TAI ≤ 3 %) — dia a dia as datas batem (D+1) e a taxa fecha ao centavo (Maestro/Visa 0,75 % → 0,95 % a partir de 24/08; Elo débito 1,5 → 1,7 %), e o que sobra é venda de academia: agosto R$ 2.451,04 bruto = 44 diárias de R$ 40 + 209 + 139 + 2×109 + 125,04. O EVO da filial 54 tem só 64 recebíveis de débito em agosto (todos os status). Provado (a) «digitado como crédito 1/1» ≥ R$ 566 (os 2×109 Elo de 11/08 caíram como débito em 12/08 e NÃO no crédito de 11/09); provado (b) «sem registro no EVO» ≥ R$ 405 (4 diárias de 03/08 + 125,04 de 07/08 + 3 diárias sem candidato); ~R$ 1.480 (37 diárias) indecidível pelo banco — decide o relatório da Getnet por código de autorização × `raw->>'authorization'` do dump. Taipas fecha (≤ 3 %): é procedimento de recepção, não de conta. Achados colaterais — os runs do importador TRUNCAM antes do fim do mês (~2.330 linhas/run: março nas 3 unidades, RDP abr/mai, ARI jul), `receiving_date` é hora local gravada como UTC, e `card_acquirer`/`bank_account` do EVO são configuração (Taipas rotula Rede/Bradesco e o dinheiro cai GETNET/Santander)
area: finance
tipo: registro
---

## A pergunta

«Não tem como uma venda não passar pelo EVO» — o registro `2026-09-15_1412` tinha o débito de agosto em RDP com **R$ 2.497,20 líquidos a mais no banco** do que no EVO. Investigado em 15/09, só `SELECT` (`banco_transacoes` × `evo_deposit_dump`), primeiro por mim, depois por três céticos de workflow com lentes distintas (artefato do dump · crédito-ou-ausente · outra origem), 74 consultas.

## O que é certo

- **É estrutural, não de agosto.** Banco «PAGAMENTO CARTAO DE DEBITO» × EVO «Debit card» por `receiving_date`, RDP: mar 5.618,46 × 3.205,21 · abr 7.397,83 × 5.360 · mai 7.280,03 × 5.613 · jun 7.702,86 × 6.099,83 · jul 8.301,58 × 6.988 · **ago 8.291,97 × 5.913,03** · set (até 15/09 × dump de 09/09) 5.403,22 × 2.768. Descontado o que o dump não cobre (abaixo), sobra **16–35 % em todos os sete meses** de RDP e 8–42 % em ARI. **Taipas fecha em 0,1–3,1 %** com o mesmo importador e o mesmo run — o gap é da recepção, não da conta.
- **Dia a dia as datas batem (D+1, sem deslocamento) e a taxa fecha ao centavo:** Maestro e Visa Electron **0,75 %** até 23/08 e **0,95 %** a partir de 24/08; Elo débito **1,5 % → 1,7 %**. 11 células dia×bandeira de agosto fecham a ≤ R$ 0,03. O EVO assume 2,00 % fixo — a linha «taxas de cartão» tem de sair do extrato.
- **O extra é venda de academia.** Bruto implícito do banco − EVO, agosto: **R$ 2.451,04 = 44 × R$ 40 (diária, 72 %) + 209 + 139 + 218 (2×109 Elo) + 125,04** (este não decompõe em preço nenhum). Em mar–set, 94 de 128 células positivas são múltiplo exato de 40. Não é outra unidade (documento GETNET fixo por conta: RDP 771882, ARI 236550, TAI 236510; nenhuma unidade tem déficit que pudesse cair em RDP), não é PIX/voucher pela maquininha (não existe complemento GETNET-PIX/VR/Alelo nas três contas), não é estacionamento.
- **O EVO da filial 54 não tem essas vendas como débito** — nem recebidas, nem canceladas, nem abertas: a sonda contou 64 recebíveis de débito na competência de agosto, todos os status; o dump tem 61 recebidos.
- **A maquininha não é integrada.** Débito: `nsu`/`tid` nulos em 426 de 426, código de autorização digitado. Crédito por recepção: 1.173 de 1.259 com `nsu`/`tid` (cobrança online/recorrência) e **86 sem** (maquininha). A recepção escolhe tipo e bandeira à mão — e erra bandeira (crédito Master implícito 1,58 % vs Visa 4,1 % em jun–ago; em 21/08 o EVO tem 209 em Visa e o banco em Master).

## As duas hipóteses — e o que o banco decide sozinho

- **(a) digitada como «Cartão de Crédito 1/1» na maquininha — PROVADA para ≥ R$ 566.** Os dois Elo de R$ 109 registrados em 11/08 como crédito sem nsu (auth 536305/546765) **entraram como GETNET-ELO DEBITO R$ 214,76 em 12/08** (sem nenhum débito Elo no EVO nesse dia) **e não apareceram no crédito Elo de 11/09** (o banco pagou 270,30 = 2×139 × 0,9723, exato). Os 209 (11/08) e 139 (17/08) casam por coincidência exata com um crédito sem nsu do dia adjacente. Elo crédito à vista mede **2,77 %** (0,9723 em 20 de 25 dias) e Amex **3,67 %** — o que torna Elo e Amex conferíveis item a item pelo crédito; Master/Visa não (resíduo diário ±R$ 100–1.000).
- **(b) sem registro nenhum no EVO — PROVADA para ≥ R$ 405.** As 4 diárias de 03/08 (R$ 160) e o 125,04 de 07/08 não têm candidato em forma alguma do EVO (crédito sem nsu, Cash, Deposit, Sales credit), nem com folga de +1 dia; em 13, 21 e 25/08 há extra de R$ 40 sem nenhum crédito sem nsu na janela (mais R$ 120).
- **O resto — ~R$ 1.480, 37 diárias de R$ 40 — o banco não decide:** há 46 diárias de crédito sem nsu registradas em agosto e 44 no extra; até 33 casam no dia, mas o crédito Master/Visa é ruidoso demais para provar que elas NÃO caíram 30 dias depois. E a hipótese (a) não cobre tudo: em 06, 20 e 27/08 há crédito sem nsu (R$ 369) com extra ZERO — crédito de verdade; 23 dos 27 planos sem nsu nunca passam pelo débito.
- **O que decide as 37:** o relatório de vendas da Getnet (débito, agosto, com data, hora, valor, bandeira e **código de autorização**) cruzado com `raw->>'authorization'`, que o EVO guarda em 100 % dos recebíveis de cartão. Autorização achada num crédito = (a); autorização sem recebível nenhum = (b), com hora para rastrear o turno. Exportação do portal Getnet é do Gustavo (§9); CSV em `Downloads`, cruzamento em SELECT + python local.

## Regra de liquidação medida (vale para o importador)

- **Crédito Getnet cai em `registration_date` + 30 × parcela + 1 → próximo dia útil**, não na `receivingDate` do EVO (que é +30). Débito: `sale_date` + 1 dia útil (em março de TAI era +1 corrido, domingos inclusive).
- Nos «Outstanding balance charge» a `sale_date` é a do contrato original; **a data da passada do cartão é `registration_date`**. A população «crédito de maquininha de agosto» é por `registration_date` (73 itens, R$ 6.436,50), não por `sale_date` (66).

## 🔴 Achados colaterais no importador

- **Os runs mensais TRUNCAM antes do fim do mês** — teto de ~2.330 linhas por run, não HTTP 500: março para em 18/03 (RDP) e 26/03 (ARI, TAI); RDP abril em 28/04, maio em 27/05; ARI julho em 29/07; agosto de RDP foi tirado em 27/08. Faltam em RDP: 20–30/03 (R$ 1.819,60 bruto de débito), 30/04 (80), 28–29/05 (399), 31/08 (240) e tudo após 09/09. Isso respondia por **74 % do «43 %» de março** e 23 % do de maio — meu número mensal era artefato nesses dois meses.
- **`receiving_date` é hora local gravada como UTC** («2026-09-09T18:59:12» sem fuso): converter para America/Sao_Paulo joga as linhas de 00:00 um dia para trás. Comparar por `(x at time zone 'UTC')::date`.
- **`card_acquirer` e `bank_account` do EVO são configuração da recepção, não fato:** Taipas rotula Rede/Cielo e Bradesco, e o dinheiro cai GETNET doc 236510 na Santander (R$ 17–23 mil/mês de débito, 249 de 362 células ao centavo). Contradiz o «Taipas zero no Santander» do §1.1 para o débito — o próprio §1.1 avisa que `bank_account` é configuração.

## O que isso muda na DRE por natureza

- «Vendas» vem do EVO por competência (regime A); **«Taxas de cartão» vem do extrato**, por bandeira e modalidade (débito 0,75/0,95 %, Elo débito 1,5/1,7 %, Elo crédito 2,77 %, Amex 3,67 %, Master/Visa à vista ≈ 2 %) — nunca dos 2 % do EVO.
- Nasce uma linha permanente de conciliação, **«cartões no banco − cartões no EVO»**: em agosto, RDP, **+R$ 2.451 bruto (1,1 % da receita de cartão)**. Ela não se esconde na taxa — é o termômetro da recepção. Taipas ≈ 0; RDP e ARI 16–42 %.
- Reversibilidade: nada foi mudado. As correções do importador (teto de linhas, fuso, dump antes do fim do mês) são código e re-dump, sem migration.

## ⚠️ Erros meus

- Chamei de «43 % em março» um gap que era 74 % artefato do dump truncado — comparei mês do banco contra um run que parava no dia 18. Régua certa: janela ≤ último `receiving_date` do run.
- Defini a população de crédito-maquininha por `sale_date` (66 itens) quando a passada do cartão é `registration_date` (73).
- Usei o `receiving_date` convertido para São Paulo em consultas iniciais — as de 00:00 andaram um dia; os números deste registro são em UTC.

## ⏳ Pendências

- Relatório Getnet de débito (agosto) com autorização → cruzar com `raw->>'authorization'` e fechar as 37 diárias (Gustavo exporta).
- Perguntar às recepções de RDP e ARI como registram diária paga em débito (Taipas registra certo).
- Corrigir o importador: teto de linhas por run, fuso do `receiving_date`, dump do mês corrente só depois do fim do mês; refazer o dump de mar–set.
- Decidir a integração: TEF na maquininha ou a «conciliação de cartões» do EVO (`conciliated` nulo em 100 %).
- Levar as taxas medidas ao cadastro de credenciamento (Legal) — memória `taxas-de-maquina-a-confirmar` atualizada com os números.
