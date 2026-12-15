# M4 — Documento Bruto, Capítulo 3

**Aberto em 01/09/2026, 07h.** O `M4/Documento_Bruto.md` bateu o **teto de tamanho da base de
conhecimento do Projeto** e recusou a gravação seguinte. Nada foi apagado: o Capítulo 2
continua inteiro em `M4/Documento_Bruto.md`, congelado na **S329** (*"Publicado — o M4 Legal
com porta própria está em produção"*).

**Este arquivo continua a numeração de lá.** A primeira seção aqui é a **S330**.

✅ **Decisão tomada em 01/09 (ver S334):** mantêm-se os **capítulos**, os **131 documentos
datados ficam** no Projeto, e o **`Documento_Vivo.md` saiu** — ele era 96% cópia literal deste
arquivo e consumia 77% do teto junto com o Bruto. **A partir daqui existe UMA linha numerada
só, e é esta.** Grave sempre no capítulo mais recente; o Capítulo 2 não aceita mais nada.
O Vivo congelado (S1–S332) está no Mac, em `M4_Historico/M4_Documento_Vivo_CONGELADO_S332_20260901.md`.


---

### S330. [01/09] ⭐⭐⭐ Wellhub das TRÊS unidades extraída — e a prova de que R$ 744 mil caem em bancos que o M4 não lê (MEDIÇÃO REAL; 70 arquivos)

#### ⭐ A prova documental: cada unidade recebe em um banco diferente

O campo **"Conta bancária"** da aba *Relatório por período* do Resumo da unidade diz, textualmente:

| Unidade | Banco onde a Wellhub deposita |
|---|---|
| Rio das Pedras | **Banco Santander (Brasil) S.A., ******21-8** — a única conta que o M4 lê |
| Aricanduva | **Itaú Unibanco S.A., ***84-3** |
| Taipas | **Banco Bradesco S.A., ***90-8** |

**Isso encerra a S307/S308 com fonte, não com hipótese.** A Wellhub paga as três; duas caem
em bancos que não estão no `banco_contas`.

#### ⭐ O tamanho do que estava invisível (jan–ago/2026, oito meses)

| mês | RDP (Santander) | ARI (Itaú) | TAI (Bradesco) | grupo |
|---|---|---|---|---|
| jan | 142.981,89 | 75.345,93 | 39.222,68 | 257.550,50 |
| fev | 126.580,28 | 63.356,32 | 34.556,99 | 224.493,59 |
| mar | 133.198,28 | 62.418,77 | 35.924,71 | 231.541,76 |
| abr | 134.797,63 | 57.047,16 | 35.461,45 | 227.306,24 |
| mai | 129.867,22 | 51.807,91 | 32.395,11 | 214.070,24 |
| jun | 118.219,54 | 46.932,65 | 31.137,69 | 196.289,88 |
| jul | 130.087,82 | 55.039,70 | 34.943,04 | 220.070,56 |
| ago | 131.620,99 | 51.841,00 | 36.928,44 | 220.390,43 |
| **total** | **1.047.353,65** | **463.789,44** | **280.570,11** | **1.791.713,20** |

⭐ **R$ 744.359,55 em oito meses — média de R$ 93.044,94 por mês — de Wellhub que nunca
apareceu em nenhum relatório do M4**, porque cai no Itaú e no Bradesco.

Somando com a TotalPass (que paga as três no Santander), a Wellhub do grupo é
**R$ 1.791.713,20 em oito meses**, contra R$ 1.047.353,65 que a gente enxergava.

#### O que ficou guardado — 70 arquivos

`~/Downloads/Wellhub/<RDP|ARI|TAI>/2026/<MÊS>/wellhub_<unidade>_2026-MM_<relatorio>.xlsx`

**As três unidades têm os três relatórios em todos os oito meses**, com uma única exceção
sistemática: ⚠️ **o "Resumo da unidade" de agosto dá "Algo deu errado" nas três** — bate com
o aviso do portal de que o pagamento de agosto só fecha depois do dia 8. O número de agosto
das três veio do *Pagamento por visitante* e do *Detalhes*, que já respondem.

Mais o arquivo de período `wellhub_rdp_2026-01-a-2026-08_detalhes-de-checkins.xlsx` na raiz
do ano da RDP.

#### ⭐ O valor por check-in é R$ 11,03 nas TRÊS unidades

Lido linha a linha nos detalhes das três: **só existem dois valores, R$ 11,03 e R$ 0,00**, em
todos os oito meses, em todas as unidades. A faixa Basic+ vale o mesmo nas três, e não houve
reajuste dentro de 2026.

#### A mecânica da extração — o que aprendi e vale para a próxima

- ⭐ **O `location id` na URL não é obrigatório.** `/new/reports/download/<tipo>` funciona e a
  unidade vem do seletor da própria página. O id da RDP (`7de22744-…`) veio da URL do Gustavo;
  o id que aparece dentro do relatório da ARI (`1f102bfa-…`) **não** funciona nessa rota.
- ⚠️ **A lista de unidades carrega assíncrona.** Se abrir o dropdown antes de ~10 s da carga,
  a Taipas simplesmente não aparece e o robô conclui "sem Taipas". **Esperar antes de abrir.**
- ⚠️ **A tela não reseta depois de baixar.** O banner "Seu relatório está pronto!" fica, e o
  clique seguinte em *Obter relatório* é engolido. **Recarregar a página entre um mês e outro**
  é o que torna o processo confiável — foi assim que a RDP saiu inteira.
- ⚠️ **Sem recarregar, o robô roda mas os downloads chegam em lote atrasado.** Cheguei a
  concluir que nada tinha baixado quando na verdade os sete arquivos entraram todos juntos
  três minutos depois. **A pasta do Mac tem cache de diretório: conferir duas vezes, com
  intervalo, antes de dizer que falhou.**
- ⚠️ **O portal fica lento depois de ~50 relatórios em uma hora.** Um relatório da Taipas
  ficou 13 minutos em "Criando…" e morreu sem entregar. Recarregar a página e refazer resolveu.
- ⚠️ **Erro meu:** um `find` sem filtro pegou o `Contas_receber.xlsx` do Gustavo e o renomeou
  para dentro de uma pasta de relatório. **Restaurado com nome, tamanho (128.508 bytes) e data
  originais.** Desde então todo comando filtra pelo padrão de nome UUID.

#### O que falta

- ⚠️ **Resumo da unidade de agosto nas três** — refazer depois do dia 8.
- ⚠️ **2025** — set a dez, para achar a data do reajuste (o +1 de teto em troca da carência) e
  fechar os doze repasses do extrato da RDP.
- ⚠️ **Conectar (ou pelo menos importar o extrato de) o Itaú da Aricanduva e o Bradesco da
  Taipas.** Sem isso, metade da receita de agregador continua fora da conciliação.
- ⚠️ **TotalPass** — portal `booking.totalpass.com`, ainda não explorado.

---

### S331. [01/09] ⭐⭐ O Swagger oficial da EVO lido inteiro — a API tem 124 caminhos, o nosso catálogo cobre 34, e eu vinha chamando o endpoint de agregador com parâmetro inventado (PESQUISA + MEDIÇÃO; feito enquanto o Gustavo dormia)

Documentos gerados: `M4/EVO_API_Conferida_na_Fonte_2026-09-01.md` e
`M4/Mensagem_TI_Gavioes_EVO_2026-09-01.md`. Artefato navegável: **"Mapa de Permissões do EVO"**.

#### A fonte

**`https://evo-integracao.w12app.com.br/swagger/index.html`** — sem o `-api`, que é só o host
das chamadas. O `/swagger/v1/swagger.json` foi lido inteiro **pelo Chrome do Gustavo**
(`fetch` na própria origem), porque o `WebFetch` não alcança.

| | |
|---|---|
| **Caminhos na API** | **124** |
| **Operações** (método + caminho) | **138** |
| Nosso catálogo | **34** |

⭐ **Os 34 estão todos corretos** — nenhum com versão errada, nome errado ou inexistente. As
correções de 24/08 (v2 em members/sales/employees, v3 em membership/membermembership,
`costcenter` numa palavra, `voucher` no singular, `accessControl` em camelCase) foram todas
confirmadas pela fonte.

#### ⭐⭐ Erro meu, achado na documentação: o endpoint de agregador tem outro nome de parâmetro

`GET /api/v1/management/aggregators/checkins/search` recebe
**`DtStart`, `DtEnd`, `IdBranch`, `IdBranchOrigin`, `CheckinBranchIds[]`, `Aggregators[]`,
`Skip`, `Take`**.

**Eu vinha mandando `startDate` e `endDate`** — nomes que inventei e registrei como palpite em
31/08. Era por isso que a amostra voltava `{"total": 0, "list": []}`: **o filtro era ignorado**.
⚠️ **Registrei na época que "não dá para separar 'filtrou e não achou' de 'ignorou o filtro'
sem a documentação". A documentação existia e eu não tinha procurado.** A lição: **antes de
chutar nome de parâmetro, procurar o Swagger** — levou uma busca.

E o retorno (`CheckinResponseItemViewModel`) traz por check-in:
`idMember · idProspect · name · originBranchId · originBranchName · checkinBranchId ·
checkinDate · checkinTime · status · **product** · tokenUsed · **aggregator**`.

⭐ **Tem o aluno, o plano e o agregador — e o caminho já responde 200 nas três unidades.**
A conferência de repasse por unidade não depende da franqueadora: depende de corrigir o nosso
código.

#### ⭐ Duas pendências antigas respondidas pela documentação

1. **`/api/v2/sales` traz o vendedor.** O retorno tem `idEmployee`, `nameEmployee`,
   `idEmployeeSale`, `nameEmployeeSale`, `idCommissionedEmployee`, `nameCommissionedEmployee`.
   A pendência de 31/08 — *"o elo teria de vir de um idEmployee dentro de /api/v2/sales — não
   verificado"* — **fica respondida: vem.** A auditoria de desconto irregular já aponta quem
   vendeu.
2. **`/api/v1/sales/sales-items` provavelmente é dispensável.** O `/api/v2/sales` traz
   `saleItens` embutido, e o item (`SaleItensViewModel`) tem `discount`, `corporateDiscount`,
   `voucher`, `idMembership`, **`idMemberMembership`**, `idService`, `idProduct`, `tax`.
   ⚠️ **Não confirmado na prática:** a amostra sem filtro de data voltou `[]` (não houve venda
   de madrugada). **Precisa de amostra com janela de data para cravar.**

#### A medição de hoje — 01/09/2026, 04h11 · 04h14 · 04h16 (São Paulo)

Sonda dos 34 caminhos rodada nas três chaves, uma depois da outra, pelo app em produção.

| Unidade | Respondem |
|---|---|
| Rio das Pedras | **24 de 34** |
| Aricanduva | **23 de 34** |
| Taipas | **23 de 34** |

**403 nas três:** `v3/membermembership` · `sales/sales-items` · `employees/permissions` ·
`v2/invoices/get-invoices` · `service`.

⭐ **403 em uma unidade só — e cada um numa unidade diferente:**

| Caminho | RDP | ARI | TAI |
|---|---|---|---|
| `/api/v1/payables` | 200 | 200 | **403** |
| `/api/v1/bank-accounts` | **403** | 200 | 200 |
| `/api/v1/voucher` | 200 | **403** | 200 |

**Não é permissão:** `receivables` 400 (quer data) · `not-renewed` 400 (quer parâmetro) ·
`receivables-conciliation` 500 nas três · `receivables/debtors` 200 na RDP e 500 nas outras
duas na mesma rodada · `members/latest-transfer` 404.

⚠️ **Correção de um registro meu:** eu tinha escrito que `/api/v1/members/latest-transfer`
"não existe assim". **Ele existe no Swagger** (*"Get member's latest branch transfer"*). O 404
é falta de parâmetro. **Sai da lista de pedidos** — era pedido inútil.

#### O que existe na API e nunca foi pedido

⭐ **`POST /api/v1/webhook`, `GET /api/v2/webhook`, `DELETE /api/v1/webhook` — a EVO tem
webhook.** Se estiver disponível no nosso perfil, o worker deixa de varrer e passa a receber
evento. **É a pergunta de maior retorno de longo prazo da mensagem.**

Outros com valor direto e nunca sondados: `membermembership/{id}` (preço praticado no
contrato) · `v2/members/{idMember}` · `members/basic` · `members/{idMember}/creditcard`
(cartão em arquivo — pega recorrente sem cartão) · `receivables/pjbank-boletos` ·
`receivables/charge-batches/{id}` · `configuration/occupation`. Mais 14 de `activities`,
6 de `appointment`, 9 de `workout`, `parking`, `pix/qr-code`, `carts`, `prospects`.

⚠️ **A API tem escrita em quase tudo** (criar venda, cancelar contrato, bloquear aluno, mandar
push). **Não usamos e não queremos** — vale dizer isso na mensagem, porque tranquiliza quem
libera.

#### A mensagem para o TI

Escrita em duas versões (WhatsApp e e-mail), em
`M4/Mensagem_TI_Gavioes_EVO_2026-09-01.md`. Estrutura:

1. **Nas três:** `membermembership` (alta), `invoices` (média), `service` (baixa).
2. **Uma por unidade:** `payables` na Taipas, `bank-accounts` na Rio das Pedras, `voucher` na
   Aricanduva — com o argumento de que **cada uma falta numa unidade diferente**, o que prova
   que a liberação saiu desigual.
3. **Uma pergunta:** o webhook está disponível?
4. ⭐ **Três pedidos devolvidos por conta própria**, um deles admitindo erro nosso
   (`latest-transfer`). **É isso que muda o tom de "o cliente pede tudo" para "o cliente
   conferiu".**

#### Fica para o nosso lado, sem depender de ninguém

- ⭐ **Corrigir `DtStart`/`DtEnd`** no `evoCatalogo.ts`.
- **Amostrar `/api/v2/sales` com janela de data** para fechar a questão do `sales-items`.
- **Ampliar a sonda** de 34 para os ~40 `GET` que interessam, incluindo webhook,
  `membermembership/{id}`, `creditcard` e `pjbank-boletos`.

---

### S332. [01/09] Nota de colisão — a seção do Legal publicado ficou só no Bruto

> _Escrita no Documento Vivo como S330 e trazida para cá na consolidação da S334, renumerada para S332. Texto original preservado; só o número mudou._

⚠️ **Registro de divergência entre os dois documentos, não de conteúdo novo.**

Enquanto esta conversa gravava a S329 (*"Wellhub das TRÊS unidades extraída…"*) no **Documento
Vivo**, a conversa paralela do M4 Legal gravou uma S329 **diferente** — *"Publicado — o M4
Legal com porta própria está em produção (CONFIRMADO NA FONTE)"* — no **Documento Bruto**.
Cada gravação partiu de uma leitura anterior à outra, então cada documento ficou com uma S329
distinta e sem a da outra.

**Como ficou reconciliado, sem apagar nada:**

| Seção | Documento Vivo | Documento Bruto |
|---|---|---|
| Wellhub das três unidades | **S329** | **S330** (restaurada aqui) |
| M4 Legal publicado | — (só no Bruto) | **S329** |
| Swagger oficial da EVO | **S331** | **S331** |

A partir da **S331** os dois voltam a ter o mesmo número e o mesmo texto. Quem procurar a
seção do Legal publicado deve olhar o **Bruto**.

**A lição, de novo:** duas conversas gravando no mesmo par de documentos colidem em minutos.
A releitura imediatamente antes de gravar pega a colisão, mas não a evita — só permite
reconciliar sem perder texto.

---

---

### S333. [01/09] 🔴 O Documento Bruto bateu o teto do Projeto — Capítulo 3 aberto, nada perdido (DECISÃO OPERACIONAL)

> _Escrita no Documento Vivo como S332 e trazida para cá na consolidação da S334, renumerada para S333. Texto original preservado; só o número mudou._

⚠️ **Aviso registrado desde a S304 e agora concretizado.** A gravação da S331 no
`M4/Documento_Bruto.md` foi **recusada**: *"this write (~429.534 tokens) would exceed the
project's maximum size (~2.000.000 tokens)"*. A base de conhecimento do Projeto tem teto e ele
chegou.

**O que foi feito, sem apagar nada:**

- `M4/Documento_Bruto.md` fica **congelado na S329** (*"Publicado — o M4 Legal com porta
  própria está em produção"*, gravada pela conversa paralela).
- Foi aberto **`M4/Documento_Bruto_Cap3.md`**, que **continua a numeração**: começa na S330.
- As duas seções desta madrugada foram para lá: **S330** (Wellhub das três unidades) e
  **S331** (Swagger da EVO).

⚠️ **Correção do mapa da S330 deste documento.** A nota de colisão dizia que a seção do
Wellhub estaria como S330 "no Bruto" — ela está no **Bruto Capítulo 3**, não no Bruto original.
Mapa correto:

| Seção | Documento Vivo | Bruto |
|---|---|---|
| Wellhub das três unidades | **S329** | **S330**, no Capítulo 3 |
| M4 Legal publicado | — | **S329**, no Capítulo 2 |
| Swagger oficial da EVO | **S331** | **S331**, no Capítulo 3 |

**Enquanto o Gustavo não decidir, grave o Bruto sempre no Capítulo 3** — o Capítulo 2 não
aceita mais nada.

#### A decisão que fica para ele

1. **Consolidar:** apagar os documentos datados que já foram absorvidos no Vivo/Bruto (há
   dezenas: `EVO_*`, `Legal_*`, `Passo_*`, `Finance_Estado_*`) e voltar a gravar num arquivo
   só. Libera muito espaço, mas perde o detalhe fino dos avulsos.
2. **Manter capítulos:** continuar como está, abrindo Capítulo 4 quando o 3 encher. Não perde
   nada, mas espalha a memória.
3. ⭐ **O meio-termo que eu sugeriria:** manter os capítulos **e** enxugar o Vivo — ele hoje
   carrega quase o mesmo detalhe do Bruto, o que era exatamente o que a convenção original
   queria evitar. O Vivo devia caber numa leitura; o Bruto é que guarda tudo.

---

### S334. [01/09] ⭐ O Documento Vivo sai do Projeto — uma linha numerada só, e o teto deixa de ser problema (APLICADO E MEDIDO)

Decisão do Gustavo depois da medição. Fecha a pergunta aberta na S333 e o aviso que vinha desde a S304.

#### A medição que decidiu
- **Base de conhecimento: 1.580.630 de 2.000.000 — 79%**, com 419.370 livres e **134 documentos**.
- **O par custava 77% do que estava em uso** (~1.210.500 dos 1.580.630). Os **131 documentos datados** juntos custavam só **23%** (~370.130).
- ⭐ **96% do Documento Vivo era cópia literal do Bruto** — das 329 seções presentes nos dois, **327 tinham texto byte a byte idêntico**. O Projeto guardava ~1,6 MB do mesmo texto duas vezes.
- ⚠️ **Ritmo medido:** de 03:31 a 13:50 a base subiu de 1.460.056 para 1.580.630 — **+120.574 em dez horas, ~11.600/hora**. No ritmo de ontem os 419.370 livres acabariam em **~36 horas**.
- ⭐ **Por que abrir capítulo não resolvia:** o teto é da **base inteira**, não de cada arquivo. O `Cap3` destravou *"este arquivo não salva mais"* e **não devolveu um byte**. Em ~36 h a recusa voltaria em qualquer documento, inclusive no capítulo novo.

#### O que foi feito
- **O `M4/Documento_Vivo.md` saiu do Projeto.** O arquivo inteiro (1.672.189 bytes, S1–S332) foi congelado no Mac antes de sair — `M4_Documentos_2026-08-31_v15/M4_Historico/M4_Documento_Vivo_CONGELADO_S332_20260901.md` — e continua existindo lá para sempre.
- **O Bruto passa a ser a única linha numerada**, em capítulos: `Documento_Bruto.md` (S1–S329) e `Documento_Bruto_Cap3.md` (S330 em diante).
- **As duas seções que só existiam no Vivo vieram para cá**, renumeradas: a nota de colisão (Vivo S330 → **S332**) e o registro do teto (Vivo S332 → **S333**). Texto preservado; só o número mudou.
- **Conferido antes de mover:** a única divergência de texto entre as duas cópias, fora as três seções finais, era a **S328 — um separador `---` a mais no Vivo**. Nenhum conteúdo ficou só do lado que saiu.
- **Os 131 documentos datados FICAM no Projeto.** Custam 23%, e são a matéria-prima que provou o valor dela em 31/08, quando o cruzamento com o log do Lovable achou 35 lacunas. **Arquivar era a alternativa a apagar; com o Vivo fora, nem isso é preciso agora.**

#### Por que isto é melhor que enxugar o Vivo
- **Libera mais** (~598 KB contra ~508 KB) e **não reescreve uma linha** — mover não é editar, então a regra do append-only fica intacta.
- ⭐ **Acaba com a causa das colisões.** Duas cópias numeradas em paralelo davam quatro pontos de gravação para duas conversas; foi isso que produziu a S300 apagada (S304) e a S329 dupla (S332). **Uma linha numerada só, e a colisão vira renumeração trivial.**

#### O que muda na rotina
- **Grave no `Documento_Bruto_Cap3.md`**, sempre. Quando ele encher, abre o Capítulo 4 continuando a numeração.
- **Não existe mais "mesmo texto pros dois"** — a regra 4 da convenção sai. É um documento, uma numeração.
- ⚠️ **A instrução do Projeto ainda manda gravar nos dois e cita o `Documento_Vivo.md`.** Precisa ser trocada, senão a próxima conversa vai procurar um arquivo que não está mais lá.
- ⏳ **Um Vivo de verdade nasce depois, com calma:** estado atual por frente, pendências abertas e um índice apontando os números do Bruto. Pequeno por construção, e nunca mais uma cópia.
