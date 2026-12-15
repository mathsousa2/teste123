---
tipo: referencia
area: finance
---

# M4 Finance — estado em 20/08/2026

Dia de decisões mais do que de código. Três frentes: integração bancária (desenhada, não
ligada), menu da conta (publicado no código, não publicado no ar), EVO (instrumentado, não
corrigido) e congelamento da dívida (em construção).

---

## 0. O que foi medido no banco hoje — leia antes de decidir qualquer coisa

| | |
|---|---|
| Amortizações registradas | **zero** |
| Meses fechados | só **junho/2026** (mes = 5), nas três unidades |
| Congelamentos ativos | RDP jun→nov (**seis meses**, à mão), ARI jun |
| Taipas | junho fechado com congelamento **desligado** |

Duas coisas saltam. A primeira: o congelamento hoje é usado como interruptor de "portal
fechado", ligado em bloco e para a frente, não como reação a evento. A segunda: **a Taipas
destoa** — o sócio da Taipas vê junho, o da RDP e o da ARI não. Se isso é intencional,
está certo; se não, é um sócio vendo o que os outros não veem.

---

## 1. Menu da conta — agrupado (proposta A)

O menu tinha nove linhas e ganhava uma linha a cada função nova. Agora:

```
Trocar unidade ›       (inalterado)
Meu perfil
Administração ›        Usuários · Unidades · Congelamento · Backup
Integração ›           EVO
Ver como investidor
Sair
```

Nove linhas → seis. Medido no navegador: 427px → 306px.

**"Banco" NÃO foi criado no submenu.** A tela não existe, e item de menu que não leva a
lugar nenhum é pior que item nenhum — a mesma regra que tirou a grade do rail do hub. O
submenu foi criado agora só para o Banco entrar depois sem mexer no menu.

A rota `/finance/integracao-evo` **não** foi renomeada. O rename para
`/finance/integracoes/evo` com redirect fica para quando o Banco existir — não há ganho em
fazer duas migrações de rota num app financeiro no ar.

Foram descartadas duas alternativas. Densificar as linhas com rótulos de seção: **medido,
não compacta** — 409px contra 427px, porque os três rótulos devolvem inteira a altura que o
padding menor economiza, e linha de 5px fica ruim no toque. Mover tudo para uma tela
`/finance/configuracoes`: 265px, é o destino certo, mas só se justifica quando a tela de
Banco existir e precisar mostrar estado (última sincronização, certificado vencendo,
transações a conciliar) — isso não cabe numa linha de menu.

---

## 2. EVO — o F2 já estava corrigido. O ladrão é outro.

A conferência de 25/07 registrou (F2) que a importação trazia só `payment_type = 'Deposit'`,
5% do faturamento. **Esse filtro não existe mais no código.** O comentário de
`importarRecebimentos` diz, correto, que grava o dump completo com todas as formas de
pagamento. Corrigir o F2 hoje seria consertar um bug morto.

O que existe é pior, porque não estava documentado:

| | linhas | valor |
|---|---:|---:|
| `evo_sales_dump` RDP jul/26 — varredura **sem** filtro | 1.871 | R$ 243.924,42 |
| `evo_deposit_dump` RDP jul/26 — varredura **com** filtro | 50 | R$ 5.480,07 |

O filtro `kept` de `importarRecebimentos` tem três condições numa expressão só (status
recebido, não cancelado, filial igual) e derruba 97% dos recebíveis. **Suspeito principal: a
filial.** `evo_credentials.evo_branch_id` está **nulo nas três unidades**, então `branchId`
cai no palpite hardcoded do `DEFAULT_BRANCH_MAP` (rdp: 54). E como as três unidades
compartilham o mesmo `dns` ("gavioes"), o filtro de filial é **necessário e provavelmente
errado ao mesmo tempo** — o pior par possível.

### O que a medição respondeu — e a suspeita estava errada

Rodada a importação com o instrumento, a tela respondeu: **50 vieram da API · 50 gravados ·
descartados: 0 sem status recebido · 0 cancelados · 0 de outra filial · Filiais encontradas:
54 (50) · 1 página · 1 requisição.**

O filtro `kept` não descartou **nada**. A filial 54 estava certa. A hipótese da filial, que
parecia a mais forte, era falsa — e teria custado um conserto no lugar errado se eu tivesse
mexido no filtro sem medir.

**A causa real estava na paginação.** `scanReceivables` pedia `take = 200`; o EVO devolve no
máximo 50 por página. O código lia `page.length < take` como fim de lista, então a **primeira
página encerrava a varredura**. E `skip += take` teria pulado 150 registros se continuasse.
Isso também explica por que a varredura de VENDAS funcionava: ela caía no fallback
`take = 50`, e com 50 uma página cheia não dispara o falso fim — paginou até o fim e trouxe
1.871.

**Corrigido e publicado no código** (build passou, 373 testes): `scanReceivables` saiu para
`evoScan.ts` (testável com fetch injetado), avança por `page.length`, só encerra em página
vazia, e devolve `paginaMaxObservada` para a tela mostrar o teto real do servidor. Um teste
simula servidor com teto de 50 e pedido de 200 e exige a leitura dos 1.871 inteiros.

Também corrigido o contador "Já importado", que travava em **1000** (limite padrão do
PostgREST) quando o banco tinha 1.871 — agora usa contagem exata sem trazer linha nenhuma.

**Consequência prática:** sem o fim prematuro, a varredura de um mês inteiro estoura o
orçamento e volta `parcial`. O botão "Continuar de onde parou" passa a ser usado de verdade,
algumas vezes seguidas. Isso é o comportamento certo, não defeito.

### O instrumento que permitiu tudo isso

**Nada foi corrigido antes de medir.** A regra do dia 17/08 valeu: capturar o cru antes de
teorizar. Foi construído primeiro o instrumento:

- colunas `id_branch_member` em `evo_deposit_dump` e `evo_sales_dump`, gravadas nas duas
  varreduras;
- `importarRecebimentos` devolve `daApi`, `descStatus`, `descCancelado`, `descFilial` — cada
  condição avaliada **independentemente**, não em cascata — mais `filiais` (top 10 por
  volume), `branchIdUsado` e `branchIdCadastrado`;
- a tela de Integração mostra as três linhas em português, com a linha da filial em âmbar
  quando o `evo_branch_id` não está cadastrado, dizendo que o filtro está rodando num palpite.

**Próximo passo:** reimportar julho da RDP com a paginação consertada e conferir se o total
se aproxima do faturamento real. A conferência de referência: das 1.871 vendas de julho, 292
têm recebimento dentro de julho (R$ 32.835,40) — e esse é só o pedaço também *registrado* em
julho, então o total tem que ser maior que isso.

---

## 3. Integração bancária — decidida, desenhada, não ligada

Análise completa em `Integracao_Bancaria_Analise_2026-08-20.md`. O resumo:

**API direta do banco ganha do agregador por uma ordem de grandeza.** Pluggy a partir de
R$ 2.500/mês (R$ 30 mil/ano) num app cujo custo de operação é Lovable + ~US$ 0,30/mês de
Orion. A adesão no Santander não tem mensalidade de integração.

**O fato que mudou o plano:** o banco debita a conta do **titular**, não da unidade
pagadora. O extrato da RDP enxerga 2,0% dos débitos de parcela. Confirmar amortização exige
Panificação Rosa (53,7%) e Aricanduva (38,8%) — 92,5% da dívida em duas adesões, e nenhuma
das duas é unidade. Por isso a conexão bancária é modelada **por CNPJ, nunca por `unit_id`**.

Migration escrita e **não aplicada**: `entidades_juridicas` + sete tabelas `banco_*`. Rodou
limpa num PostgreSQL 16 real com 12 testes de regra passando (deduplicação, imutabilidade,
mês 0-indexed, transferência interna sem par, rateio maior que a transação, confirmação de
amortização com débito da conta errada).

Regras permanentes que saíram dela: somente leitura, nunca iniciação de pagamento; nenhuma
tabela guarda segredo, só a referência ao Vault; extrato não aparece para sócio-investidor;
`banco_transacoes` não alimenta o DRE, só `banco_conciliacoes`.

### A trava do Passo 1 caiu — e a resposta estava no próprio app

Os dados de `financiamentos` respondem a pergunta que eu tratei como aberta o dia inteiro:

| Titular | Banco | Ag. | Conta de débito | Contratos | Saldo |
|---|---|---|---|---:|---:|
| INDUSTRIA E COMERCIO DE PANIFICACAO ROSA | Santander | 0001 | 000130348073 | 2 | R$ 2.623.139,90 |
| ACADEMIA ARICANDUVA LTDA | Santander | 0001 | 000130348107 | 4 | R$ 1.895.956,22 |
| ACADEMIA X 4 LTDA | Santander | 0001 | 000130348066 | 1 | R$ 266.177,21 |
| ACADEMIA RIO DAS PEDRAS LTDA | Santander | 0001 | 000130349218 | 1 | R$ 99.135,33 |

**Um banco só.** E o recebível cru do EVO traz `bankAccount: "Santander"`, então a conta de
movimento da academia também é lá. **Isso encerra a discussão do agregador**: API direta,
sem mensalidade, contra R$ 2.500/mês do Pluggy.

### O mapeamento que faltava — e o escopo decidido

**ACADEMIA X 4 LTDA = unidade TAIPAS.** Informado pelo Gustavo em 20/08 e não estava escrito
em lugar nenhum. Com isso o quadro fecha: três entidades viram unidades, uma não.

| CNPJ | Unidade | Sincroniza |
|---|---|---|
| ACADEMIA RIO DAS PEDRAS LTDA | Rio das Pedras (`rdp`) | sim |
| ACADEMIA ARICANDUVA LTDA | Aricanduva (`ari`) | sim |
| ACADEMIA X 4 LTDA | **Taipas** (`tai`) | sim |
| INDUSTRIA E COMERCIO DE PANIFICACAO ROSA | nenhuma | **não** |

**O que custa deixar a Rosa de fora:** ela carrega os dois FGI — 2 Milhões (R$ 2.094.679,65) e
600K (R$ 528.460,25), os únicos com capitalização, R$ 360 mil em títulos. São **53,7% da
dívida** sem confirmação automática por extrato; para eles a confirmação continua dependendo
de reimportar o PDF. As três sincronizadas cobrem R$ 2.261.268,76 (46,3%).

**Por que isso pesa menos do que parece:** os dois FGI têm as **menores** taxas implícitas da
carteira (1,13% e 1,14% a.m. contra 1,58%–1,91% dos CDC), então o critério padrão do simulador
— maior taxa — ataca eles por último. E para **caixa** não há perda: quem paga é a RDP, então a
saída aparece no extrato dela de qualquer jeito; o que não se vê é o dinheiro chegando do outro
lado.

*Em aberto: se a Rosa fica de fora por escolha ou por falta de acesso à conta.*

---

## 4. Congelamento — o que foi pedido, o que eu entendi errado, e o que foi feito

**Erro de leitura, registrado para não se repetir:** durante boa parte do dia eu tratei
"congelamento" como *esconder a tela do sócio*. **Não é.** No M4 Finance congelamento é **o
sócio não receber naquele mês** — está escrito na própria tela: *"Os sócios não recebem nos
meses congelados."* O pedido do Gustavo era ligar isso à dívida: o dinheiro que não foi
distribuído vai amortizar, e ele escolhe quais contratos. Toda a comparação que eu montei
antes respondia outra pergunta.

### 4.1 O que ele pediu — congelamento com destino (feito: "só anotar")

Hoje congelar retém o resultado e para aí: o campo de observação fica em branco e o sócio
não sabe para onde foi o dinheiro dele. Do outro lado, `financiamento_planos` está **vazia**,
o simulador mostra *"Meta mensal R$ 0,00 — sem plano de amortização definido"* e não faz
ideia de que seis meses da RDP já foram retidos. As duas pontas não se falam.

Construído nesta rodada, na modalidade **"só anotar"** (decisão explícita do Gustavo):

- `resultado_congelado` ganhou `destino` (`amortizacao` / `reinvestimento` / `outro`),
  `destino_escopo` (`todas` / `selecao`) e `observacao_auto`.
- Tabela `congelamento_contratos` guarda os contratos escolhidos quando o escopo é seleção.
- A tela pergunta "Para onde vai esse dinheiro?" e, se for dívida, quais contratos.
- A observação que o sócio lê **se escreve sozinha** a partir do destino — e no instante em
  que o Gustavo digitar por cima, `observacao_auto` vira false e o app **nunca mais**
  sobrescreve aquele texto.

**Trava desta rodada:** o destino **não** alimenta o simulador, **não** cria plano e **não**
muda nenhuma conta. É rastro. As duas modalidades maiores ficaram na mesa: *anotar e usar*
(o retido vira a meta de amortização) e *anotar, usar e cobrar* (mês congelado sem
amortização confirmada vira alerta). A terceira não faz sentido hoje — com zero amortizações
registradas, o alerta nasceria gritando.

### 4.2 O retrato da dívida — construído no caminho, e vale por si

Saiu da leitura errada, mas resolve um problema real e independente: `resultado_congelado`
não guarda coluna nenhuma de dívida, e os números de dívida do sócio são calculados vivos. No
dia em que começarem os R$ 80–170 mil/mês de amortização, cada amortização reescreve
`saldo_devedor` e junho/2026, já fechado, passa a mostrar outro número — silencioso,
retroativo, sem rastro.

**Construído:**

- `divida_congelada` — uma linha por contrato por mês fechado. Cabeçalho denormalizado **de
  propósito** (o contrato pode ser renomeado depois; o retrato não acompanha), mais
  `saldo_devedor`, `a_pagar_total`, `parcela_mes`, `amortizacao_mes`, `juros_mes`,
  `parcelas_pagas/total`. Mês 0-indexed com `COMMENT` gritante.
- **Grava sempre todos os contratos.** A seleção "todas ou algumas" é de **exibição**, não de
  gravação, e mora em `financiamentos.mostrar_no_portal`. O registro é barato; ninguém se
  arrepende de ter o retrato completo.
- Invariante: **o retrato existe se e somente se o mês está fechado.** `reopenMonth` apaga;
  fechar de novo tira foto nova.
- Mês fechado antes desta mudança (junho/2026) não tem retrato: o portal cai no cálculo vivo
  e diz isso na tela, em vez de mostrar vazio.
- Um teste trava a regra: com o mês fechado, alterar `saldo_devedor` não muda o que o portal
  devolve. Quem religar o cálculo vivo no mês fechado quebra o teste.

**Pendência de texto:** o subtítulo da tela de Dívida ainda diz *"Os valores vêm dos
contratos, não dependem do fechamento do mês."* Era verdade até o retrato existir e agora
contradiz, num mês fechado, a própria linha que aparece embaixo. Uma linha de texto, ainda
não trocada.

---

## 5. O painel de Segurança do Lovable — 6 problemas, 4 deles de propósito

O painel apareceu com **"6 Problemas"** e o botão "Tentar corrigir tudo". **Não foi apertado**,
e continua valendo a restrição permanente: aquele botão reescreve RLS e permissões de função
sem supervisão, num banco com 42 tabelas de políticas afinadas à mão.

Os seis foram levantados por consulta direta ao catálogo:

| | O que é | Veredicto |
|---|---|---|
| `_slugify_unit` | função sem `search_path` fixo (invoker) | **corrigido** |
| `care_role_rank` | função sem `search_path` fixo (invoker) | **corrigido** |
| `_backup_extras_rdp_20260810` | RLS ligada, zero policies | **de propósito** |
| `care_phone_verifications` | RLS ligada, zero policies | **de propósito** |
| `care_wa_sent` | RLS ligada, zero policies | **de propósito** |
| `care_wa_debug` | RLS ligada, zero policies | **de propósito** |

As duas funções ganharam `ALTER FUNCTION ... SET search_path = public, pg_temp` — sem tocar
no corpo.

As quatro tabelas **não são um buraco: são o contrário.** RLS ligada sem nenhuma policy é o
estado *deny-all* — ninguém lê, ninguém escreve, exceto o `service_role`. É exatamente o que
se quer para código de verificação de telefone, para payload cru de WhatsApp e para o backup
dos financiamentos da RDP, que em 17/08 foi deliberadamente fechado para `service_role`.
As 56 linhas continuam lá, intactas.

**"Tentar corrigir tudo" adicionaria policies nessas quatro** — ou seja, abriria quatro
tabelas que estão corretamente fechadas, inclusive o backup que não pode ser tocado. O botão
que promete consertar segurança causaria a única falha de segurança da lista.

Para não se repetir a discussão, as quatro ganharam `COMMENT ON TABLE` dizendo, no próprio
banco, que o deny-all é intencional e que o scanner marca isso como problema sem ser.

---

## 6. A tela de conferência do EVO — construída

O `LancarEvoDialog` deixou de ser uma confirmação e virou conferência. O que ele resolve, em
números: GymPass e TotalPass **nunca** vêm do EVO (as plataformas pagam por repasse mensal, não
recebível a recebível), saíam da prévia zerados e vinham **marcados** — confirmar apagaria
**R$ 258.515,98**, o que junho da RDP tem lançado nas duas.

Agora: bloco de dinheiro com composição por forma de pagamento; a segunda opinião do dump de
vendas (R$ 243.924,42 contra R$ 223.762,97 — competência × caixa); comparação com o mês
anterior; painel âmbar do que falta para o mês fechar; veredictos por linha; "Discordo deste
valor" abrindo na própria linha com motivo obrigatório e rastro (`origem`, `origem_ref`,
`valor_origem`, `ajuste_motivo`); e duas travas duras — importação parcial e mês fechado.
GymPass e TotalPass nunca entram no array enviado ao `evoAplicarNoDre`, travado por teste.

A importação também parou de descartar o payload: passou a gravar `bankAccount`,
`competenceDate`, `saleDate`, `pixOrigin`, `fees`, `cardAcquirer`, `cardFlag`, `idSale`, a
parcela e o `raw` inteiro. **A pergunta do PIX se responde sozinha na próxima importação.**

O bloco de indicadores da unidade ficou desenhado e **não construído** — sem `members` e sem
catracas (403), não há fonte.

## 7. Participações — cota espelhada

Medido: **Aricanduva soma 132%** (Carlos, Claudio, Leandro e Patrícia, todos com 33%) e **RDP
soma 160%** contando João Pedro, suspenso com 60%. O portal calcula `resultado × pct` por
pessoa, individualmente, e nada no app somava — por isso nunca quebrou. O e-mail de fechamento
e o Orion vão somar.

Causa confirmada pelo Gustavo: **Claudio e Patrícia são casal e representam a mesma cota.**

Construído: `user_units.cota_espelha_de`. Quem for marcado **continua vendo a participação
dele igual** — inegociável — e a cota conta uma vez só em toda soma. Seletor "Esta cota é a
mesma de…" na tela de Usuários, mais aviso em âmbar quando a unidade não fecha 100%.

### O que a cota espelhada revelou — e o resíduo de 60% que ninguém via

Marcada a Patrícia, o aviso da tela passou a mostrar **"Rio das Pedras soma 135%"** — e não havia
linha nenhuma para revisar. Os 60% que faltavam eram do **João Pedro, arquivado em 15/07/2026**.

`listAllUsers` filtra `archived_at is null`, então ele não aparece em *nenhum* dos três filtros
(Ativo, Suspenso, Todos mostram só os não arquivados). Mas `listUserUnitsAdmin` lê `user_units`
inteira. **O aviso somava alguém invisível e pedia uma ação impossível.** Não havia como chegar
nele pela interface — nem para editar, nem para remover: a função de excluir conta órfã também
ignora arquivados.

**Removido em 21/08:** a linha `user_units` do João Pedro — `rdp: 60%` — foi apagada. O perfil
arquivado ficou (preserva histórico). **Se algum dia for engano, o valor era 60% da Rio das
Pedras**, user_id `64c34dd5-9153-4cb3-a3ea-26d434fc3f06`.

Situação depois: **Aricanduva 99,999%** (o Gustavo ajustou os três para 33,333%), **Taipas 100%**,
**Rio das Pedras 75%** — porque a Patrícia ainda espelha na RDP. Desfazendo o espelho **só na Rio
das Pedras**, fecha 100%: lá o casal tem duas cotas de verdade. Na Aricanduva o espelho fica.

**A regra que estava faltando, e virou tarefa:** *o aviso e a lista têm que enxergar as mesmas
pessoas.* Aviso calculado sobre população diferente da que a tela mostra não é aviso, é beco sem
saída. Foi pedido: filtro "Arquivados" na tela, o aviso nomeando quem está invisível, e o
arquivamento perguntando o que fazer com a participação.

### A armadilha original

**Ninguém foi marcado** por mim — ficou para o Gustavo, unidade por unidade. E há uma armadilha: o casal
tem participação em **duas** unidades (`rdp: 25` e `ari: 33` cada um). A ARI soma 132% e
precisa do espelho; a **RDP soma exatamente 100%** com quatro pessoas a 25%, então espelhar lá
derrubaria para 75% e deixaria 25% sem dono. Ou a RDP tem quatro cotas de verdade, ou os
percentuais dela também estão errados.

## 8. Aberto

- **Reimportar julho da RDP** com a paginação consertada e conferir o total contra as 292
  linhas de referência. Vai voltar `parcial` — clicar "Continuar de onde parou" até o fim.
- **Participações societárias fora de 100%.** Aricanduva soma **132%** (Carlos, Claudio,
  Leandro e Patrícia, todos com 33%) e o portal calcula a fatia de cada um como
  `resultado × pct`. Nada no app soma as participações, então ninguém percebeu — mas o e-mail
  de fechamento e o Orion vão somar. Caso conhecido: **Patrícia é esposa do Claudio e os dois
  devem ver a mesma cota**, o que o modelo atual não sabe representar. Falta decidir se vira
  uma "cota espelhada" (ela vê 33%, mas conta uma vez só). Na RDP os aprovados fecham 100%,
  mas João Pedro está lá com 60% suspenso: reativá-lo leva a unidade a 160%.
- **O sócio-investidor vê a tela do operador.** Confirmado que Claudio é `socio_investidor`
  aprovado: ele enxerga o bloco CONFERÊNCIAS (auditoria interna do importador de PDF), o
  cronograma parcela a parcela e o simulador de amortização com Exportar. Decidir se é
  intencional.
- **O subtítulo da tela de Dívida NÃO precisa mais mudar.** Decidido em 20/08: a tela voltou a
  mostrar sempre "hoje" e o retrato continua sendo gravado sem aparecer — serve ao e-mail
  trimestral e a um gráfico de evolução futuro. A frase voltou a ser verdadeira sozinha.
- **Baixa de parcela por vencimento — decidida, não construída.** Hoje quatro parcelas de
  agosto já venceram e continuam contando como dívida em aberto: **R$ 94.950,53** a mais no
  saldo, porque a última posição do banco é de 05/08. Decisão do Gustavo: dar baixa por
  vencimento, já que tudo está em débito automático. Regras combinadas: **derivar na leitura,
  nunca gravar `status = paga` por presunção** (senão a reimportação do PDF entra em conflito);
  linha na tela dizendo "saldo estimado — N parcelas presumidas pagas"; amortização
  extraordinária continua exigindo reimportação; e a trava de cronograma atrasado precisa ser
  afrouxada junto, senão vira ruído que se ignora por rotina.
- **`evo_credentials.secret_key` continua em texto puro** (F7). É **pré-requisito** para
  qualquer credencial bancária entrar — a regra foi escrita de manhã e continua valendo.
- **Nada foi publicado hoje.** Tudo está no preview.
- **Em quais bancos estão as contas correntes dos quatro CNPJs.** Decide o custo da
  integração bancária.
- **Taipas com junho fechado e descongelado** enquanto RDP e ARI estão congelados —
  confirmar se é intencional.
- **CNPJs dos titulares** continuam nulos nos oito contratos. `entidades_juridicas` resolve
  quando a migration bancária for aplicada.
- **Nunca apertar "Tentar corrigir tudo"** no painel de Segurança do Lovable — reforçado
  hoje com caso concreto (item 5).
- Itens herdados de 17/08 que não foram tocados hoje: `RESEND_WEBHOOK_SECRET` e o webhook,
  fluxo de e-mail para sócios-investidores, o mesmo número em três lugares, 25
  vulnerabilidades de dependência.

---

*Complementa `Finance_Estado_2026-08-17.md`, `Conferencia_Finance_2026-07-25.md` (F2, F3, F7)
e `Integracao_Bancaria_Analise_2026-08-20.md`.*

