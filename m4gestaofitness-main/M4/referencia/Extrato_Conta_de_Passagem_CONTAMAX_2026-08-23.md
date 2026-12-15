---
tipo: referencia
area: banco
---

# A conta corrente é varrida a zero todo dia — e o R$ 7.380,04 está explicado

**23/08/2026** · fecha a pendência aberta em `Extrato_Conferencia_Cruzada_2026-08-21.md`

## O que aconteceu

Na primeira execução **automática** do worker — 22/08 às 06:10 — entrou **1
lançamento novo** e 77 repetidos:

```
2026-08-21 · DEBITO · APLICACAO CONTAMAX · −7.380,04
```

É exatamente o número que estava em aberto. A leitura manual de 21/08 às 22:17
pegou o extrato antes de o banco lançar a aplicação automática do fim do dia; o
worker pegou na manhã seguinte. **Não era coincidência nem erro de modelo: era
uma linha que ainda não existia quando eu olhei.**

## O que é o ContaMax

Serviço do Santander Empresas ([página oficial](https://www.santander.com.br/investimentos/contamax-cdb-di-empresarial)):

- No **fim do dia**, se o saldo da conta corrente é positivo, ele é aplicado
  automaticamente num **CDB DI**.
- Se o saldo fica negativo, o valor é **resgatado automaticamente** de volta.
- **Liquidez imediata**, rende **diariamente**, atrelado ao CDI.
- **IR e IOF já saem descontados** — o rendimento é creditado líquido.

Ou seja, é exatamente o que o extrato mostra: o banco varre a conta todo dia.

## Medido no nosso extrato (15–22/08)

| | |
|---|---|
| `APLICACAO CONTAMAX` | 3 linhas · −143.452,40 |
| `RESGATE CONTAMAX AUTOMATICO` | 2 linhas · +36.487,93 |
| líquido da janela 17–21/08, **total** | **R$ 0,00** |
| líquido **sem CONTAMAX** | R$ 106.964,47 |

A conta corrente é uma **conta de passagem**. O saldo é zerado todo dia.

### Três consequências práticas

1. **"Líquido do extrato" não serve de conferência.** Vai dar ~zero sempre. A
   conferência tem que ser **sem CONTAMAX** — e é isso que a regra
   *"aplicação/resgate — mesma empresa, mesmo dinheiro → fora do DRE"* já faz. Ela
   não era arrumação, era necessidade.
2. **Saldo de caixa não está na conta corrente.** Está na aplicação. Qualquer
   leitura de disponibilidade tem que olhar o ContaMax, não o saldo da conta.
3. **Na carga histórica**, se algum mês fechar com líquido total diferente de
   zero, aí sim é notícia.

## O rendimento não aparece no extrato que lemos

O Gustavo mostrou uma linha `7000 RENDIMENTO LIQUIDO DE CONTAMAX · R$ 0,62`.
Conferido no banco: **nenhuma** das 78 transações de 15–22/08 tem "RENDIMENTO",
"IOF" ou "IR" no histórico ou no complemento.

Duas explicações possíveis, e a carga histórica decide:

- o rendimento é creditado **periodicamente** (fim de mês) e a nossa janela de 7
  dias não pegou; ou
- ele é creditado **dentro da aplicação**, e não passa pela conta corrente — nesse
  caso o worker nunca vai vê-lo, porque lê o extrato da conta, não o da aplicação.

**Decisão que vai aparecer junto:** rendimento de aplicação é **receita
financeira**, e o `SCHEMA` do DRE **não tem linha para isso**. Faturamento Bruto
só tem Vendas, GymPass e TotalPass; Não Operacional só tem Financiamentos,
Amortização, Tarifas bancárias e Investimentos. Hoje esse dinheiro só teria como
destino "fora do DRE", o que é errado — é receita de verdade, só que pequena.

## O worker, medido

| Quando (BRT) | Janela | Novas | Repetidas | Status |
|---|---|---|---|---|
| 21/08 22:17 | 15–22/08 | 77 | 0 | ok |
| 21/08 22:18 | 15–22/08 | 0 | 77 | ok |
| **22/08 06:10** | 15–22/08 | **1** | 77 | ok |

A terceira é a primeira execução **sem ninguém olhando**. O agendador dentro do
container funciona, a janela móvel de 7 dias funciona, e o dedupe segurou 77
linhas repetidas sem duplicar nada.

## Atualização manual — desenho proposto (não construído)

Hoje não existe botão: a máquina roda às 06:10 e pronto. A máquina **não abre
porta** de propósito, então o caminho não é expor um endpoint.

**Proposta:** um pedido gravado no banco.

- Tabela `banco_sync_pedidos` (ou flag em `banco_conexoes`) com quem pediu e
  quando.
- O agendador, que já está acordado, passa a checar a cada ~60 s com **um SELECT
  barato**. Se há pedido pendente, roda a sincronização e marca o pedido como
  atendido.
- A execução aparece em `banco_sync_execucoes` marcada como manual, com o autor.
- Trava no servidor: só admin, e no máximo 1 pedido a cada 10 minutos.

Assim a máquina continua sem porta aberta, sem token da Fly guardado em lugar
nenhum, e sem nenhuma chamada extra ao banco enquanto ninguém pede.

**Custos:**

- **Fly:** zero a mais. A máquina já roda 24/7 (~US$ 2,02/mês) e um SELECT por
  minuto não muda isso.
- **Supabase:** desprezível.
- **Santander: desconhecido.** A tarifa da API não é pública — não está no site
  do banco nem em material de terceiros. Quem sabe é o gerente / o contrato de
  cash management. Cada sincronização são ~2 chamadas (token + extrato, 1
  página). Hoje isso dá ~60 chamadas/mês; com refresh manual sobe proporcional.

**Segurança de dedupe já provada:** a execução de 22/08 releu a mesma janela e
gravou 1 nova / 77 repetidas, sem duplicar. Reler no meio do dia é seguro.

