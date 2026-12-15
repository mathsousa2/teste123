---
tipo: referencia
area: finance
---

# Finance — estado em 23/08/2026

Documento para ler primeiro.

Protótipo da conciliação: https://claude.ai/code/artifact/cada98b2-6dc1-402f-bb19-cdd3c54dd335
Mockup do "Atualizar agora": https://claude.ai/code/artifact/3239613d-28f2-4758-ac8a-5e91fafebfa4

---

## O que entrou em produção hoje

### 1. Importar extrato por período, da tela

Funcionando ponta a ponta em `m4gestaofitness.com.br/finance/integracao-banco`.

| Camada | O que é | Estado |
|---|---|---|
| Banco | `banco_sync_pedidos` + 5 funções (`banco_pedido_criar/pegar/fechar/expirar`, `banco_meses_carregados`) | no ar |
| Worker | `agenda.js` confere a fila a cada 60 s; `worker-banco.js` ganhou `--conta` | deployado na Fly |
| Tela | tira de 12 meses, período personalizado, fila e histórico | publicada |

O pedido não vai por HTTP: a tela grava uma linha no banco e o worker, que já
está acordado, lê. A máquina continua **sem porta aberta**.

### 2. Modelo de conciliação

`banco_conciliacoes` completada (destino, label, lote, substitui_fixa, três
travas de coerência) e **6 funções novas**: `banco_conciliar`,
`banco_desfazer_lote`, `banco_pendentes`, `banco_pendentes_contagem`,
`banco_conciliado_por_linha`, `banco_conciliado_detalhe`. Funções `banco_*`
foram de 13 para 19, todas com `search_path` fixo.

**Testado antes de rodar**: 27 casos num Postgres local com esqueleto das tabelas
reais. Um pegou bug de verdade — `banco_pendentes` não rodava, porque `valor` é
ao mesmo tempo coluna de saída da função e coluna da tabela, e o Postgres recusa
por ambiguidade. Teria estourado no primeiro clique.

**Volta completa provada em produção**, e desfeita em seguida:

| passo | resultado |
|---|---|
| `banco_pendentes_contagem()` | 1040 |
| classificar `APLICACAO CONTAMAX` de 21/08 como *fora do DRE* | gravou |
| o que ficou | destino `fora`, `row_id` nulo, unidade `rdp`, competência 2026/mês 7, R$ 7.380,04 |
| `banco_conciliado_por_linha('rdp',2026,7)` | **0 linhas** — `fora` não soma |
| pendentes | 1040 → 1039 |
| `banco_desfazer_lote(...)` | 1 apagada |
| estado final | 1040 pendentes, 0 conciliações |

`monthly_entries` (66) e `extras` (59) intactos do começo ao fim.

**Limpeza junto:** `anon` tinha INSERT/UPDATE/DELETE/TRUNCATE em
`banco_conciliacoes` e `banco_transacoes`. O RLS já bloqueava, mas o grant era
porta esperando política errada. Removido.

## A decisão de fundo da conciliação

**A conciliação não escreve no DRE.** Ela guarda "esta linha do extrato virou
tanto nesta linha", e o DRE passa a **ler** a soma. É o que faz o hover funcionar
e o desfazer ser possível. Se escrevesse no valor do mês, a origem sumia no
primeiro clique.

Só `linha` e `extra` somam. `fora` (CONTAMAX, transferência interna), `evo`
(já entrou pelo recebível) e `cadastro` (o valor vem do cadastro) valem zero no
DRE — mas **tiram o item da fila**, porque decidir que algo não é DRE também é
uma decisão.

## Carga histórica — o que já está no banco

| Mês | Linhas | Dias com movimento | Período |
|---|---|---|---|
| ago/2026 | 142 | 11 | 10/08 a 24/08 |
| jul/2026 | 414 | 23 | mês inteiro |
| jun/2026 | 484 | 21 | mês inteiro |
| **total** | **1.040** | **55** | |

**A API do Santander deixa voltar pelo menos até 1º de junho.** Maio/2026 até
set/2025 estão a um clique cada, ~2 chamadas por mês.

## A conta é de passagem — 54 dos 55 dias fecham em R$ 0,00

O ContaMax varre a conta corrente todo dia. Consequências: "líquido do extrato"
não serve de conferência (dá zero sempre — a conferência é **sem CONTAMAX**);
saldo de caixa está na aplicação; e um mês que **não** fechar em zero é notícia.

O único dia que não fecha é **24/08 — um dia que ainda não aconteceu.** Ver
abaixo.

## O extrato traz data no futuro

Domingo, 23/08, o banco já tinha **dois PIX de R$ 40,00 datados de 24/08**. PIX
recebido no fim de semana entra com a data do próximo dia útil.

- `banco_meses_carregados` pode mostrar `ultima` depois de hoje. Não é bug.
- **Ao conferir se um dia fecha em zero, descarte o último dia carregado** — ele
  quase sempre está incompleto. Checagem ingênua dá alarme falso diário.
- `banco_pedido_criar` recusa `_ate` no futuro, mas a API devolve essas linhas
  mesmo assim. Nada se perde.
- Reler é seguro; o hábito certo é **reler os últimos dias**.

## O volume real

Julho: **414 linhas** — 117 de cartão (uma ação só), 23 de ContaMax (fora do
DRE) e **274 operacionais** que precisam de decisão. ~12 por dia útil.

## O DRE está quase vazio

**66 linhas em `monthly_entries`, no total.** 51 num único mês da RDP, e 5 em
cada um dos outros três registros. Isso muda o que a conciliação é: não é
corrigir um DRE que existe, é **como o DRE passa a ser preenchido**.

*A conferir na tela:* o "Faturamento R$ 0,00 em maio" anotado em 21/08 não bate —
no mês fechado, `vendas`, `gympass` e `totalpass` estão preenchidos. Pode ter
sido eu olhando um mês vazio e chamando de bug.

## Correções minhas registradas hoje

1. **Volume**: errei duas vezes antes de medir (~50/mês, depois ~340; é 414/274).
2. **Janelas sobrepostas são seguras** — a ocorrência é contada dentro do dia e do
   grupo de linhas idênticas. Eu vinha dizendo o contrário.
3. **`String(date).slice(0,10)`** deu `"Mon Aug 10"` em produção. Corrigido com
   `to_char`. Meu Postgres falso devolvia texto — o dublê estava errado no ponto
   que importava.
4. **"Todas as funções têm search_path"** — conclusão de consulta que filtrava só
   `security definer`. Hoje são zero funções sem.
5. **O `description` do recebível não nomeia o plano** — nomeia o meio de pagamento.
6. **"O SQL editor do Lovable roda como service_role"** — não roda. O console
   entra como papel de banco `postgres`, mas `auth.role()` e `auth.uid()` vêm
   **nulos**, porque `auth.role()` lê o token JWT da requisição e console não tem
   token. A trava bloqueia o console igualmente, o meu e o dele. Não é buraco: a
   conexão do console já é dona do banco. Para testar, define-se o claim do JWT
   dentro da própria instrução, válido só naquela transação.

**A causa é sempre a mesma: concluir por inferência em vez de medir.**

## Segurança

6 achados, **nenhum do banco**. As 19 funções `banco*` estão restritas, todas com
`search_path`, e `anon` não escreve mais em tabela nenhuma do módulo.

**Regra que continua valendo: nunca apertar "Tentar corrigir tudo".** O conserto
automático de "RLS sem policy" é *criar policy* — abriria as tabelas hoje
trancadas, incluindo `_backup_extras_rdp_20260810`.

---

## Em andamento

**Mensagem no Lovable, enviada 23/08 às 18:34** — aba **Conciliação** (v1: ver,
classificar, lote, desfazer, totais do mês com detalhe), rename para
**Importar / Importar novamente / Importar período**, e botão **Visualizar** no
card do mês levando à Conciliação já filtrada.

### Decisão de sequência: o DRE fica de fora desta rodada

O `combineEntries` **não** foi tocado, de propósito. Motivo achado ao ler
`combine.ts`: despesa e entrada extra não usam o id da linha — usam chave
sintética **`__g_<grupo>`** montada dentro de `extrasByRowForMonth`. Errar isso
põe dinheiro no grupo errado **sem erro na tela**. Somado ao fato de que
`combineEntries` é lido por todas as telas de DRE, era risco demais junto com uma
tela nova.

Ordem escolhida: classificar → conferir os totais na própria tela → só então
ligar no DRE. Com o DRE quase vazio, número errado entrando é pior que número
certo esperando fora.

### Onde a tela mora, e por quê

Proposta do Gustavo: manter tudo em `integracao-banco` e o card do mês virar
Visualizar / Importar novamente. **Metade aceita** — o botão Visualizar é melhor
do que a alternativa. A tela, não, por três razões do código:

1. `/finance/integracao-banco` não está na barra de abas: mora em Conta →
   Integração → Banco, três cliques, dentro de administração.
2. O Período (mês/ano) está **desligado nessa rota de propósito** — painel de
   saúde não tem competência. Conciliação precisa do seletor.
3. É o painel da encanação: certificado, log, erro cru de HTTP. E um contador
   "274" pendurado num menu chamado *Integração* lê-se como 274 problemas.

### As três conciliações não são a mesma coisa

| | Compara | Unidade de trabalho | Ritmo |
|---|---|---|---|
| EVO | total do mês × DRE | 2 linhas (`vendas`, `taxas`) | fechamento mensal, tela já existe |
| Banco | cada lançamento × linha do DRE | ~274 decisões | diário |
| GetNet | crédito por bandeira × bruto vendido | nenhuma | é relatório, não fila |

Elas se tocam numa linha só: o crédito `GETNET-MASTER` é item da fila, liquidação
do que o EVO já lançou, e matéria-prima do relatório de taxas. Por isso o destino
`evo` existe — tira da fila, não soma, e produz o dado do relatório.

---

## Decisões ainda abertas (do Gustavo)

1. **Rendimento do ContaMax** — receita financeira sem linha no `SCHEMA`.
2. **Estorno de despesa** — crédito que reduz linha de despesa não tem destino.
   (O banco aceita valor negativo de propósito; a definição é dele.)
3. **Fechar julho no DRE** de ARI e TAI.

## Informação a buscar

- **Tarifa da API do Santander** (gerente / contrato de cash management).
- **De onde veio o print `RENDIMENTO LIQUIDO DE CONTAMAX · R$ 0,62`**.
- **As 5 perguntas para o gerente** sobre planos e preços — estão em
  `Taxas_Maquininha_Ponto_de_Partida_2026-08-23.md`.

## Fila técnica

- **Ligar a conciliação no DRE** — quarta fonte no `combineEntries`, com a chave
  `__g_<grupo>` tratada, e `substitui_fixa` suprimindo a fixa da linha no mês.
- **Faturamento R$ 0,00 em maio/2026 na RDP** — reconferir antes de tratar como bug.
- **Verificar se `upsertEntry` aceita valor negativo.**
- **Estreitar `evoAplicarNoDre`**: o servidor aceita `rowId` gympass/totalpass.
- **Carga histórica do EVO** — só julho está completo.
- **Checagem de dia que fecha em zero precisa descartar o último dia.**
- **Dívidas**: falha de Postgres no worker não deixa rastro fora do log da
  máquina; `banco_sync_execucoes.erro` guarda trecho cru de HTTP; DDL não
  versionada; `janela_ate` calculada em UTC.

## Próximos grandes assuntos

1. **Ligar a conciliação no DRE**, depois de classificar e conferir.
2. **Relatório de taxas da maquininha** — ver
   `Taxas_Maquininha_Ponto_de_Partida_2026-08-23.md`, agora com a seção 9
   (adquirente é variável). Falta o que só o Gustavo tem: planos e preços por
   unidade, tabela de taxas do contrato, e as respostas do gerente.

