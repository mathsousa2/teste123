---
tipo: referencia
area: banco
---

# Extrato real × M4 — primeira conferência cruzada (21/08/2026, 23h08)

> Primeira leitura do extrato de produção pelo worker (`--seco`, nada gravado).
> Conta `0001.000130349218`, ACADEMIA RIO DAS PEDRAS, janela 01–21/08. 269
> lançamentos. Entradas **526.605,50**, saídas **519.225,46**, líquido **7.380,04**.

---

## 1. A validação que estava em aberto: confirmada por quatro lados

Procurávamos o débito do **CDC Life Fitness, R$ 4.393,18**, vencimento 09/08.
Ele está lá — **em 10/08**:

```
10/08/2026  -  4393.18  PREST. EMPREST/FINANC. C/ GARANTIA   PARC 008/036 860000037710
```

| o que o extrato diz | o que o M4 tem | |
|---|---|---|
| `860000037710` | `nro_contrato = 00330001860000037710` | ✅ |
| `036` parcelas | `prazo_meses = 36` | ✅ |
| parcela **008** | liberação 09/12/2025 → 8ª parcela = 09/08/2026 | ✅ |
| R$ 4.393,18 | valor de parcela do cadastro | ✅ |

**A baixa automática por vencimento construída em 20/08 está falando a verdade.**
Não é mais presunção conferida contra si mesma: o banco confirma contrato, prazo,
número da parcela e valor.

---

## 2. E ensinou uma regra nova: vencimento em fim de semana debita no próximo dia útil

**09/08/2026 caiu num domingo.** O banco debitou na segunda, 10/08. Óbvio depois de
ver, e não estava em lugar nenhum do modelo.

**Consequência a decidir, não resolvida aqui:** a baixa por vencimento marca a
parcela na data de vencimento. Quando o vencimento cai sexta-a-domingo perto da
virada do mês, o caixa sai **no mês seguinte**. Com os dias de vencimento que
existem hoje (9, 15, 17, 19, 25, 26, 28), o caso concreto é **dia 28 em fevereiro
caindo em fim de semana** — o CDC Movement. Se a baixa é por competência, não muda
nada; se é por caixa, muda de mês.

Fica como pergunta em aberto, não como correção: **a baixa por vencimento é
competência ou caixa?**

---

## 3. Achado que não tem nada a ver com o worker: R$ 20.331,71 pagos duas vezes

Em **17/08**, dois débitos de valor idêntico:

```
17/08/2026  -  20331.71  PAGAMENTO CONTA LUZ EM CANAIS       INTERNET AES ELETROPAULO
17/08/2026  -  20331.71  DEBITO AUT. CTA ENERGIA ELETRICA    luz enel
```

Os dois são débito (nenhum é estorno — estorno viria como crédito). É o padrão
clássico de conta paga no canal **e** debitada no automático. **R$ 20.331,71 a
recuperar da Enel**, se confirmar.

Não é conclusão, é o que está no extrato. Vale ligar.

---

## 4. A conta da Rio das Pedras banca os financiamentos das outras entidades

Isso muda o entendimento do modelo. O cadastro diz que quatro CDCs da Aricanduva
debitam na conta `000130348107` e os dois FGI da Panificação Rosa na `000130348073`
— contas de **outros titulares**. Mas o dinheiro sai daqui:

```
17/08  -  66193.32  PIX AGENDADO   lepada                      (= valor do FGI)
19/08  -   9846.76  PIX ENVIADO    ACADEMIA ARICANDUVA LTDA    (≈ CDC Aricanduva 370K)
17/08  -  14949.81  PIX ENVIADO    ACADEMIA ARICANDUVA LTDA
17/08  -   1728.15  PIX AGENDADO   ACADEMIA X 4 LTDA
03/08  -   2047.00  PIX ENVIADO    lepada
```

**Correção de uma anotação minha.** Em `sonda-santander.js` eu escrevi que o FGI e o
CDC Aricanduva "debitam em contas de OUTROS titulares" e por isso não apareceriam
aqui. Meia verdade: o *débito* é lá, mas o *dinheiro* é daqui. Uma leitura só da
conta da RDP vê a saída de caixa dos oito contratos, mesmo dos seis que não são
dela.

Reforça o item já aberto do **"Titular ≠ unidade"**, e acrescenta um: existe fluxo
intercompany recorrente que o DRE precisa saber classificar.

---

## 5. Segurança — o extrato é mais sensível do que a gente tratou até agora

O bloco de 06/08 é **folha de pagamento**: ~35 PIX nominais para pessoas físicas,
com nome completo. E os PIX recebidos trazem **CPF no `historicComplement`**.

A regra "extrato nunca visível ao sócio-investidor" já existia. Isto mostra que ela
não é sobre saldo — é sobre **nome e CPF de funcionário**. A RLS admin-only das
`banco_*` cobre, mas qualquer tela futura que exponha `bruto` precisa ser tratada
como dado pessoal, não como dado financeiro.

---

## 6. Correções técnicas medidas nesta rodada

**`_pageable` de produção não tem `totalPages`.** Veio só
`{"totalRecords":"269"}` — e nenhum cursor `_nextPage`, porque uma página bastou. O
worker já lida (só usa `totalRecords` e o tamanho da página), mas o mock
`teste-worker.js` devolve `totalPages`, então **o mock é mais generoso que o banco
real**. Não invalida o teste de paginação; registra que a forma real é mais pobre.

**`historicComplement` às vezes é uma data.** `TARIFA AVULSA ENVIO PIX` traz
`20/08/2026` no complemento — a data da operação tarifada. Texto livre, sem
problema para o hash, mas não é "descrição" no sentido que o nome sugere.

**Erro de usabilidade meu:** deixei o `client_id` mudo junto com os segredos. Ele
não é segredo e o eco desligado impede conferir a colagem. Corrigir.

---

## 7. O que isso destrava

A leitura está provada ponta a ponta contra dado real, e a gravação está provada
contra o `banco_ingerir` de produção em transação revertida. **Falta só decidir
onde o worker mora** — recomendação registrada em
`M4/Worker_Banco_Cliente_e_Papel_2026-08-21`: Fly.io.

