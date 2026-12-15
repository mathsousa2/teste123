---
tipo: referencia
area: legal
---

# Pedido de leitura do extrato — código pronto para subir

**23/08/2026** · implementa o que ficou decidido em `Finance_Estado_2026-08-23.md`

Entregue ao Gustavo: `PASSO-A-PASSO.md`, `sql-pedidos.sql`, `agenda.js`,
`worker-banco.js`, `prompt-lovable.md`. Nada foi aplicado — está tudo esperando
ele rodar.

## O mecanismo

A máquina do worker não abre porta. A tela grava uma linha em
`banco_sync_pedidos`; o agendador, que já está acordado, confere a fila a cada 60
segundos com um SELECT barato e atende. Nenhuma chamada ao Santander enquanto
ninguém pede.

`banco_pedido_criar` (tela) → `banco_pedido_pegar` (worker, com
`FOR UPDATE SKIP LOCKED`) → worker roda `--de --ate --conta` →
`banco_pedido_fechar`. Órfão preso em `rodando` vira erro honesto depois de 30
minutos, via `banco_pedido_expirar`.

`banco_meses_carregados` responde a pergunta que hoje ninguém consegue responder:
**quais meses já existem no banco.**

## Duas decisões mudadas em relação ao mockup

**1. A trava de 10 minutos é por janela, não geral.** No mockup era um cadeado que
travava tudo. Errado para o caso real: puxar doze meses seguidos é uso legítimo, e
um cadeado global obrigaria a esperar duas horas. A regra ficou: **a mesma janela**
pedida de novo em menos de 10 minutos é recusada; janelas diferentes entram na
fila. Isso mata o refresh nervoso do "Atualizar agora" (que é sempre a mesma
janela de 7 dias) sem atrapalhar a carga histórica.

**2. Existe fila.** Até 24 pedidos pendentes por conta, atendidos em ordem, seis
por rodada. Doze meses enfileirados drenam em ~12 minutos.

## Mudança no worker

Uma linha de comportamento novo: `--conta <uuid>`, para o pedido ler só a conta
pedida. Sem isso, um pedido de julho da RDP puxaria julho de todas as contas
ativas quando ARI e TAI entrarem. O resto de `worker-banco.js` está intocado.

`agenda.js` foi reescrito: o laço agora acorda a cada 60 s em vez de dormir até as
06:10, atende pedidos, e dispara o sync diário quando o relógio de parede de São
Paulo cruza `HORA_SYNC`. Se `DATABASE_URL` faltar, o modo pedido se desliga
sozinho e o horário diário continua funcionando.

## Testado antes de entregar

Suíte de integração com Postgres e worker falsos, em `/tmp`:

| Cenário | Resultado |
|---|---|
| pedido na fila | reivindicado, worker chamado com `--de --ate --conta`, fechado como `feito` |
| worker sai com código ≠ 0 | pedido fechado como `erro`, com a razão |
| sem `DATABASE_URL` | "modo pedido DESLIGADO", horário diário intacto |
| Postgres fora do ar | loga, recua (60s → 120s → … → 10 min), **não morre** |
| horário diário | dispara no minuto certo do relógio de São Paulo |

O recuo progressivo existe porque, sem ele, banco fora do ar viraria uma linha de
log por segundo para sempre.

## O que se descobre ao rodar

O passo 2 inclui um pedido de teste da janela **10 a 16/08**, que hoje não existe
no banco. Se falhar, a mensagem de erro diz **até onde a API do Santander deixa
voltar** — informação que não existe em documentação e que define se a carga
histórica alcança maio e junho.

## Depois disso

A tela (passo 3, `prompt-lovable.md`), o Gustavo puxando os meses sozinho, e só
então a tela de conciliação — construída contra meses reais em vez de cinco dias.

