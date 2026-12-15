---
tipo: referencia
area: evo
---

# Carga histórica do EVO concluída — seis meses, três unidades

**27/08/2026, noite.** Dezesseis importações rodadas pelo Chrome, mês a mês, unidade a
unidade. Fecha o gargalo apontado em `Auditoria_Escopo_e_Medicoes_2026-08-24` §7 e no
artefato de prontidão: *"o banco tem seis meses, o EVO tem um."*

Agora os dois têm seis.

## O estado, conferido no banco

| Unidade | Meses | Linhas | Recebido | Filiais distintas |
|---|---|---|---|---|
| Rio das Pedras | 6 | **12.882** | R$ 1.425.204,19 | 1 (54) |
| Aricanduva | 6 | **11.335** | R$ 1.009.864,18 | 1 (14) |
| Taipas | 6 | **13.084** | R$ 1.313.497,13 | 1 (13) |

Março a agosto/2026, `evo_deposit_dump`. **37.301 linhas, R$ 3.748.565,50.**
Antes desta noite eram 2.966 linhas de um mês só, em duas unidades.

### Mês a mês

| Mês | Rio das Pedras | Aricanduva | Taipas |
|---|---|---|---|
| mar/2026 | 2.330 · R$ 240.970,94 | 2.324 · R$ 188.977,89 | 2.344 · R$ 233.189,77 |
| abr/2026 | 2.254 · R$ 234.946,42 | 2.272 · R$ 184.797,38 | 2.526 · R$ 244.590,42 |
| mai/2026 | 2.081 · R$ 233.727,58 | 1.828 · R$ 165.170,56 | 2.153 · R$ 217.629,66 |
| jun/2026 | **2.810 · R$ 280.067,19** | 2.719 · R$ 203.713,00 | 2.678 · R$ 241.785,17 |
| jul/2026 | 1.732 · R$ 219.418,73 | 1.121 · R$ 134.145,86 | **1.779 · R$ 196.291,08** |
| ago/2026 | 1.675 · R$ 216.073,33 | 1.071 · R$ 133.059,49 | 1.604 · R$ 180.011,03 |

Julho de RDP e Aricanduva **não foi tocado** — já estava carregado e não havia motivo
para regravar.

## A Taipas funciona

Este é o achado que não estava previsto. A chave da Taipas tem **30 dos 34 caminhos
bloqueados** — mas `/api/v1/receivables`, que é o que a importação usa, responde. Ela
saiu de **zero recebíveis** para **13.084 linhas e R$ 1,31 milhão** em seis meses.

Ou seja: a liberação que falta na Taipas trava a auditoria, mas **não trava a
importação**. Não era preciso esperar.

## O susto do meio do caminho, e por que ele valeu

No terceiro mês eu quase parei tudo. Três coisas assustaram ao mesmo tempo:

1. As três unidades deram quase o mesmo total em março — 2.330, 2.324 e 2.344.
2. A tela disse **"zero"** para abril da Rio das Pedras.
3. O diálogo avisa que a importação **apaga o mês inteiro** antes de gravar.

A hipótese era feia: cada unidade estaria apagando a anterior, e o filtro por filial não
estaria filtrando nada.

**Fui conferir no banco em vez de acreditar na tela**, e a hipótese morreu:

```sql
-- zero id_receivable em comum entre as três, em março
sobrepos_rdp_ari = 0 · sobrepos_rdp_tai = 0
-- e uma única filial por mês-unidade, a certa
rdp → 54 · ari → 14 · tai → 13
```

Valores bem diferentes (R$ 240.970,94 · R$ 188.977,89 · R$ 233.189,77), zero
sobreposição de id, uma filial por unidade. Os dados são separados; a semelhança nos
totais é coincidência de porte. E abril da RDP tinha **2.254 linhas**, não zero —
**quem errou foi a minha leitura do texto da tela**, não a importação.

**Lição registrada: o texto da tela não é fonte de verdade para conferência de carga.**
O resto da noite foi conferido só por consulta ao banco.

## O único item que precisou de mão

**Junho da Rio das Pedras** falhou no laço automático. O motivo é uma boa notícia: o mês
já tinha 113 linhas antigas, então o diálogo trocou o botão de *"Importar junho"* para
**"Apagar junho e importar de novo"** — e meu script, que só clica em botão que começa
com "Importar", **se recusou a clicar num botão destrutivo que não reconhecia**.

Rodei na mão depois de ler o texto: apagou **113 linhas** (`evo_deposit_dump`, `rdp`,
junho/2026, R$ 10.125,93 — resto parcial, com `id_branch_member` nulo) e regravou
**2.810 linhas, R$ 280.067,19**. As 113 estavam claramente erradas: Aricanduva e Taipas
tinham ~2.700 no mesmo mês.

## O que isto destrava

- **Vendido × Recebido · Direto** — a única auditoria que já provou o método (46 de 48
  em julho) agora tem **seis meses e três unidades** para rodar, em vez de um mês e uma.
- **Vendido × Recebido · Cartão** — o lado do EVO deixou de ser o impedimento. O que
  falta agora é só a GetNet: Extrato Eletrônico e tabela de taxas.
- **Qualquer série temporal** — sazonalidade, coorte de venda, evolução de ticket. Não
  existia nada disso com um mês.
- **A Taipas entra no jogo.** R$ 1,31 milhão que não estava em lugar nenhum.

## O que continua em aberto

- **A pergunta do `idBranchMember` ao gerente.** A carga foi feita com o filtro atual,
  que na Aricanduva descartou 45 recebíveis em julho — provavelmente receita legítima.
  Se a resposta mudar o filtro, **basta reimportar**: a importação regrava o mês inteiro,
  nada fica preso. O que a pergunta trava é confiar nos números, não carregá-los.
- **A varredura de vendas (`evo_sales_dump`) não foi tocada** — de propósito. Reimportar
  vendas apagaria as 1.311 linhas da Aricanduva, das quais 169 são de meses anteriores e
  podem não voltar. Continua sendo a foto de 11/08.
- **Taipas continua com 4 de 34 caminhos** — o pedido está com a franqueadora.

## Nota de desempenho, para quem for construir o worker do EVO

Cada mês levou **~7 minutos**, não os 2 que a tela estima — os meses cheios têm ~2.500
linhas, cerca de 50 páginas, e o limite de 40 requisições por minuto é compartilhado
pelas três chaves. Dezesseis importações consumiram **cerca de 1h50 de relógio**.

É exatamente o argumento a favor do worker: alguém teve de assistir a isso. Numa máquina
agendada, seria às 3h da manhã.

