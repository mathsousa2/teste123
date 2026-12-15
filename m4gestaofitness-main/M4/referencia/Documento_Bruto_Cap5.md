---
tipo: referencia
area: metodo
---

# M4 — Documento Bruto, Capítulo 5

**Aberto em 01/09/2026.** Continua a numeração do `M4/Documento_Bruto_Cap4.md` (S335–S339),
que continua o `Cap3` (S330–S334), que continua o `M4/Documento_Bruto.md` (S1–S329, congelado).
**A primeira seção aqui é a S340.**

⚠️ **O Capítulo 4 NÃO está cheio.** Abri capítulo novo pelas **mesmas duas razões da S336**, e
elas não mudaram em nada desde hoje de manhã:

1. **Gravar no Cap4 exigiria eu redigitar o texto da outra conversa.** O `project_write`
   substitui o documento inteiro; não existe acrescentar. O Cap4 volta na resposta como texto, e
   reproduzi-lo é transcrição à mão — o que o §7.1 do padrão proíbe. Ali estão os hashes das
   policies (`23f0579add3738e6183b05c91d60b871`), os commits (`17618eaf`, `66230cd8`,
   `56790a2e`) e a contagem `3 · 3 · 3` do `legal_pode_conferir`. Um caractere errado e o
   registro mente.
2. ⭐ **A conversa do M4 Legal está gravando no Cap4 neste momento** — a S339 fecha com o 52, o
   52b e o 53 em aberto, ou seja, ela vai voltar. Reescrever o arquivo inteiro a partir de uma
   leitura de agora é exatamente o gesto que produziu as três colisões (S332, S334, S336).

> ⚠️ **Isto continua sendo contorno, não solução.** A causa raiz nomeada na S336 segue de pé: *a
> única primitiva de escrita é substituir o arquivo inteiro, então toda gravação é uma corrida.*
> Capítulo por conversa ativa é o único append que não passa por cima de ninguém — e o preço é a
> memória espalhada em cinco arquivos. **A solução de verdade seria um arquivo por sessão, ou um
> append real.**

**Grave sempre no capítulo mais recente**, salvo quando outra conversa estiver ativa nele.

---

### S340. [01/09] ⭐⭐ A pergunta do Gustavo mudou a ordem — o gargalo da auditoria não é a franqueadora, são os 22 endpoints abertos que ninguém colhe (MEDIÇÃO NO BANCO; nada construído)

Pedido dele, com as palavras dele:

> **"os 2 sao importantes mas nosso foco nao sao os endpoints para conseguirmos criar toda a
> auditoria?"**

**Ele está certo, e a minha lista estava errada.** Eu vinha propondo transferência interna →
TotalPass → tela de Agregadores. Nenhum desses três constrói auditoria nenhuma sozinho.

#### ⭐⭐ O achado: "endpoint" tem dois sentidos, e eu vinha medindo só um

A S331 mediu **permissão**: 24 de 34 caminhos respondem 200 na Rio das Pedras, 23 na Aricanduva e
23 na Taipas. Eu reportei isso como se respondesse à pergunta *"temos o dado?"*. **Não responde.**

Medido agora, no banco de produção, tabela por tabela:

| Tabela | Linhas | Cobertura |
|---|---|---|
| `evo_deposit_dump` | **37.301** | 01/03/2026 → 31/08/2026, três unidades |
| `evo_sales_dump` | **3.182** | ⚠️ só `rdp` e `ari`, até 31/07/2026 |
| `banco_transacoes` | 11.669 | três contas |
| `banco_conciliacoes` | **0** | — |

**E não existe tabela nenhuma para:** check-ins de agregador · planos (`membership`) · alunos
(`members`) · despesas (`payables`) · funcionários (`employees`) · vouchers · notas fiscais.
Conferido na lista completa de 77 tabelas do schema `public`.

> ⭐ **De 24 portas abertas, entramos em 2.** O mapa de 403 mede quem nos deixa entrar; ele nunca
> mediu em quantas salas já entramos. São duas perguntas diferentes e eu estava dando a resposta
> da primeira para as duas.

#### ⭐ O degrau que ninguém escreveu na lista

A sequência combinada era: **corrigir o parâmetro** (feito, prompt 44, `f95f4c4e`) → **TotalPass**
→ **tela de Agregadores**. Entre "o endpoint responde" e "a tela mostra" falta um degrau que nunca
foi nomeado por ninguém, nem por ele nem por mim:

> **O coletor.** A tela de Agregadores não tem de onde ler. O endpoint devolveu **25.340**
> check-ins numa janela de 30 dias na amostra de hoje, com `idMember`, `product` e `aggregator` —
> e **nenhum deles é gravado em lugar nenhum.** A amostra é lida na hora e jogada fora.

#### O mapa: cada auditoria, o que ela precisa, e quem a trava

| Auditoria | Precisa de | Endpoint responde? | Dado em casa? | **Quem trava** |
|---|---|---|---|---|
| Repasse de agregador (Wellhub/TotalPass) | `aggregators/checkins/search` + relatório do portal + extrato | ✅ 200 nas 3 | ❌ nada | **nós** (coletor) — e o extrato de ARI/TAI |
| Recebível × extrato | `receivables` + `banco_transacoes` | ✅ | ⚠️ mar–ago | **nós** (jan/fev + transferência interna) |
| Venda × recebível | `/api/v2/sales` | ✅ | ❌ TAI zero, ago zero | **nós** |
| Desconto irregular + vendedor | `saleItens.discount/voucher` + `nameEmployeeSale` | ✅ (v2/sales) | ❌ o dump não tem essas colunas | **nós** |
| Preço praticado × tabela **na venda** | `saleItens.idMembership` + `/api/v3/membership` | ✅ os dois | ❌ | **nós** |
| Preço praticado × tabela **na carteira** | `/api/v3/membermembership` | ❌ 403 nas 3 | ❌ | ⭐ **franqueadora — o único** |
| Despesa | `/api/v1/payables` | ✅ RDP e ARI · ❌ TAI | ❌ | franqueadora (só TAI) |
| Nota fiscal | `/api/v2/invoices/get-invoices` | ❌ 403 nas 3 | ❌ | franqueadora (média) |

⭐ **De oito auditorias, uma está inteiramente travada pela franqueadora** (a carteira, via
`membermembership`) **e uma parcialmente** (despesa da Taipas). **As outras seis dependem só de
nós.** A mensagem para o TI continua valendo e continua importante — mas ela destrava **uma**
auditoria, não a auditoria.

#### 🔴 Dois buracos achados durante a medição, nenhum deles conhecido antes

**1. O `evo_sales_dump` está praticamente vazio, e a Taipas não existe nele.**

```
mes      rdp    ari    tai
2026-01     1      —      —
2026-02     3      2      —
2026-03     3      4      —
2026-04     2      4      —
2026-05    12     13      —
2026-06   124    124      —
2026-07  1719   1142      —
2026-08     —      —      —
```

A curva 1 · 3 · 3 · 2 · 12 · 124 · 1719 não é volume de venda: **é uma carga retroativa que
subiu e parou.** A Taipas tem **zero linhas** desde sempre, e **agosto inteiro está vazio nas
três**. ⚠️ Não sei ainda se o worker de vendas parou, se nunca rodou para a Taipas, ou se o
filtro exclui a unidade — **é diagnóstico a fazer, não conclusão.**

**2. O `evo_deposit_dump` cai em julho nas três, e mais na Aricanduva.**

| mês | rdp | ari | tai | soma recebida |
|---|---|---|---|---|
| 2026-03 | 2.330 | 2.324 | 2.344 | R$ 663.139 |
| 2026-04 | 2.254 | 2.272 | 2.526 | R$ 664.334 |
| 2026-05 | 2.081 | 1.828 | 2.153 | R$ 616.528 |
| 2026-06 | 2.810 | 2.719 | 2.678 | R$ 725.565 |
| **2026-07** | **1.732** | **1.121** | **1.779** | R$ 549.856 |
| **2026-08** | **1.675** | **1.071** | **1.604** | R$ 529.144 |

Aricanduva cai **59%** de junho para julho; Rio das Pedras 38%; Taipas 34%.
⚠️ **Registro como pergunta, não como fato.** Pode ser queda real de recebimento, pode ser carga
incompleta. **Não invento a causa** — é o mesmo erro do "Wellhub não tem repasse em ARI e TAI",
onde a medição estava certa e a leitura errada. Precisa ser conferido contra o extrato antes de
virar afirmação.

E ainda: **janeiro e fevereiro de 2026 não existem no `evo_deposit_dump`** — a série começa em
01/03.

#### A ordem que eu recomendo agora, e a razão de cada posição

1. ⭐ **Coletor de check-ins de agregador.** Endpoint já responde nas três, corrigido hoje. É a
   auditoria que ele persegue desde a investigação da Wellhub, e **entrega o TotalPass de brinde**
   — o mesmo endpoint traz os dois agregadores no campo `aggregator`, sem raspar portal. O item 4
   da lista dele deixa de precisar de portal para o volume; o portal só continua necessário para
   o valor por check-in e o teto.
   ⚠️ **A terceira perna (o extrato) só fecha 100% na Rio das Pedras** enquanto a Wellhub da
   Aricanduva cair no Itaú e a da Taipas no Bradesco. Ele já sabia disso e já perguntou. **Duas
   pernas de três já pegam check-in registrado e não pago** — que é onde estavam os 9.560
   check-ins não remunerados da RDP.
2. **Coletor de vendas de verdade** (`/api/v2/sales` com `saleItens`). É o maior destravamento
   único: abre desconto irregular, vendedor, venda × recebível e preço na venda — **quatro
   auditorias de uma vez.** Antes dele, diagnosticar por que a Taipas tem zero.
3. **Transferência interna** — não é auditoria nova, é **limpeza da base de uma que já existe**.
   Os R$ 1.293.733,55 em 109 lançamentos poluem qualquer conferência contra o extrato. Sobe de
   posição quando a conciliação for construída, não antes.
4. **Tela de Agregadores** — depois do coletor, não antes. Hoje ela seria uma tela bonita lendo
   de lugar nenhum.

#### ⚠️ Erro meu, e é de ordenação

Eu propus a sequência **transferência interna → TotalPass → tela**, e defendi cada item pelo
mérito próprio. **Nenhum dos três produz uma auditoria funcionando**, e o degrau que produz — o
coletor — não estava em lista nenhuma. Foi a pergunta dele que expôs isso.

> ⭐ **A lição: "o endpoint responde 200" e "o dado está em casa" são frases diferentes, e eu
> vinha usando a primeira para responder a segunda.** Toda vez que eu reportar cobertura de API,
> a medição de par é a contagem de linhas na tabela correspondente. Sem ela, o número de portas
> abertas é uma métrica que se sente como progresso e não é.

#### Fica aberto

- ⏳ **Decisão dele sobre a ordem acima** — nada construído até ele escolher.
- ⏳ 🔴 **Diagnosticar o `evo_sales_dump`**: por que a Taipas tem zero e agosto está vazio nas três.
- ⏳ ⚠️ **Conferir a queda de julho/agosto do `evo_deposit_dump`** contra o extrato antes de
  chamá-la de queda real.
- ⏳ Janeiro e fevereiro de 2026 ausentes no `evo_deposit_dump`.
- ⏳ A mensagem para o TI da Gaviões (S331) — segue valendo, com `bank-accounts` e `sales-items`
  fora da lista. Destrava a auditoria de carteira e a despesa da Taipas.
- ⏳ A conta da Wellhub de ARI e TAI (Itaú e Bradesco) — sem ela a perna do extrato não fecha
  nessas duas.
- ⏳ ⚠️ **A EVO diz que 10.400 recebíveis da Taipas caem no Bradesco** enquanto sincronizamos o
  Santander dela (S331). Não resolvido.
- ⏳ Transferência interna: 109 lançamentos, R$ 1.293.733,55, campo `transferencia_interna` é
  código morto.
- ⏳ A instrução do Projeto ainda manda gravar no `M4/Documento_Vivo.md`, que não existe mais
  (S334, S336). **Terceira sessão seguida em que isso é anotado.**

---

### S341. [01/09] ⭐ O prompt 54 escrito — e ler o código antes achou três armadilhas, uma delas o terceiro zero silencioso do projeto (PROMPT ESCRITO, nada aplicado)

Resposta dele à ordem da S340, inteira: **"ok vamos"** — o coletor de check-ins.

Antes de escrever uma linha do prompt, li: `evo.functions.ts`, `evoScan.ts`, `evoCatalogo.ts` e,
por subagente, as **1.381 linhas** de `integracao-evo.tsx`. As três armadilhas abaixo **não
apareceriam em nenhuma medição** — só na leitura.

#### 🔴 Armadilha 1: a lista vem em `list`, e o varredor do projeto não sabe ler `list`

`scanReceivables`, linha a linha, lê a página assim:

```ts
const page: any[] = Array.isArray(r.body) ? r.body : (r.body?.data ?? r.body?.items ?? []);
```

O endpoint de agregador responde `{"total":25340,"list":[…]}`. **`list` não está nessa linha.**
Quem copiar o varredor recebe `page = []`, o laço lê isso como *"fim real da lista"*, e a
importação termina **com sucesso, sem erro, e zero linhas gravadas**.

> ⭐ **Seria o terceiro zero silencioso deste projeto**, e os três têm a mesma forma: o PostgREST
> cortando em 1.000 linhas sem avisar (R$ 96.795,86 a menos no DRE), o `startDate` inventado que
> fazia o filtro ser ignorado, e agora este. **A família toda é "a leitura devolveu vazio e o
> código interpretou vazio como resposta".** O prompt manda, explicitamente: se `list` não
> existir, **devolver o corpo cru em vez de zero.**

#### ⭐ Armadilha 2 virou a melhor ferramenta do prompt: este endpoint devolve `total`

O `/api/v1/receivables` não diz quantos itens existem — por isso o varredor só sabe que acabou
quando a página volta vazia. **Este diz.** Guardando o `total` da primeira página, a conferência
deixa de depender do laço:

> **Terminou sem parcial ⇒ linhas gravadas na janela tem de ser IGUAL ao `total` que a API
> declarou.** Diferente disso, alguma coisa se perdeu — e a tela mostra os dois números lado a
> lado em vez de esconder.

É a primeira vez neste projeto que uma importação tem prova de completude vinda da própria fonte.
⚠️ **A frase acima contém o erro que a S342 achou** — "linhas gravadas" ficou ambíguo, e a
ambiguidade foi parar no código.

#### ⚠️ Armadilha 3: não sabemos se a chave de uma unidade enxerga só ela — e não vamos adivinhar

A importação de recebíveis **filtra por `idBranchMember`** justamente porque a chave enxerga mais
de uma filial. No endpoint de check-in não sabemos, e errar para qualquer lado é caro: filtrar de
menos triplica dinheiro entre unidades, filtrar de mais some com check-in pago.

**Decisão de desenho:** não mandar `IdBranch`/`IdBranchOrigin`/`CheckinBranchIds`, não descartar
linha nenhuma, gravar `origin_branch_id` **e** `checkin_branch_id`, e **devolver o histograma de
filiais na resposta** — igual ao que `contarFiliais` já faz. **A primeira importação responde a
pergunta em vez de a gente supor.**

> ⭐ **Consequência de modelagem que ficou escrita na migration:** a coluna `unit_id` significa
> **a chave que leu**, não a unidade onde o check-in aconteceu. Quem diz onde aconteceu é
> `checkin_branch_id` — e é nele que as auditorias vão juntar, não no `unit_id`.

#### A chave de deduplicação: o retorno não tem `idCheckin`

`CheckinResponseItemViewModel` não traz id de check-in. Em vez de inventar chave, **fui procurar
precedente no próprio projeto e ele existe**: `banco_transacoes` tem uma coluna `hash_dedupe text`
calculada em código, com `UNIQUE (conta_id, hash_dedupe)` — e ela já se provou (a última execução
do extrato registrou *"2 nova(s) · 61 repetida(s)"*).

Copiei a forma: **`hash_dedupe` + `UNIQUE (unit_id, hash_dedupe)`**, montado de
`id_member · id_prospect · checkin_branch_id · checkin_date · checkin_time · aggregator`.
O aceite exige `count(*) = count(distinct hash_dedupe)`, **e o prompt proíbe o agente de trocar a
chave sozinho se der diferente** — é para ele contar, não consertar.

#### A conta que o prompt precisa dizer em voz alta

25.340 check-ins a `Take=200` são **~127 requisições**; a 1,7s de espaçamento, **~218 segundos**.
O `BUDGET_MS` do projeto é **100.000**. Logo:

> **Um mês de uma unidade vem parcial por construção, e vai precisar de duas ou três
> continuações. Isso é o esperado, não é bug** — e o prompt manda **não** contornar aumentando o
> orçamento, porque `BUDGET_MS`, `MAX_ITEMS` e `RATE_INTERVAL_MS` são compartilhados com a
> importação de recebíveis, que está em produção alimentando o DRE.

Por isso o escopo cria **`src/lib/integrations/evoCheckins.ts` novo** e declara
**`evoScan.ts` intocável** — em vez de generalizar o varredor existente.

#### 🔴 O ponto da tela que quebra em silêncio

Na rota, o diálogo de confirmação decide por **`const isRec = confirmacao.tipo === "recebiveis"`**
(linha 1323) sobre uma união de **dois** casos. Acrescentar um terceiro tipo sem mexer nisso faz o
diálogo do check-in **dizer "vendas"** — texto errado num botão que apaga e regrava um mês.
Está nomeado no prompt como ponto obrigatório.

#### ⚠️ Achado colateral que agrava a S340: o `evo_sales_dump` não é só parcial, é velho

Medido: **`id_branch_member` é nulo nas 3.182 linhas**, nas duas unidades. O comentário do próprio
código diz que esse campo entrou no mapeamento em **20/08/2026** e que *"«Importar de novo» o mês
as preenche"*.

> **Logo: nenhuma linha do dump de vendas foi reimportada desde 20/08.** A S340 registrou "carga
> que subiu e parou"; a causa fica mais precisa — **parou antes de o mapeamento atual existir.**

#### ⚠️ Erro meu, achado na conferência do próprio prompt

Escrevi o escopo com `supabase/migrations/`. **As migrations deste projeto moram em
`drizzle/migrations/`**, com SQL à mão, `meta/NNNN_snapshot.json` e uma entrada no
`meta/_journal.json`. O maior índice era **0009**. Corrigido antes de mandar, com o aviso de que
**se a 0010 já existir quando o agente chegar, ele use a seguinte e diga qual usou** — porque a
outra conversa está viva no mesmo repositório.

---

### S342. [01/09] ⭐ O 54 conferido pelo `get_diff` — escopo limpo, banco certo, e um defeito na melhor ideia do prompt, que era erro meu (NO AR EM PRÉ-VISUALIZAÇÃO, `8aa65b67`; 54b escrito)

Gustavo: **"54 pronto"**. Conferência feita **de fora, pelo MCP** — nunca pelo relato do agente.

#### O escopo, arquivo por arquivo contra a tabela do prompt

`list_edits` → o commit é **`8aa65b6756d91adb676af070aa63a28afef97601`**, *"Adicionou coletor
check-ins EVO"*, 01/09 16:39:24Z. `get_diff` devolveu **7 arquivos**:

| Arquivo | Ação | Declarado? |
|---|---|---|
| `drizzle/migrations/0011_evo_checkin_dump.sql` | novo, 52 linhas | ✅ |
| `drizzle/migrations/meta/0011_snapshot.json` | novo | ✅ |
| `drizzle/migrations/meta/_journal.json` | +1 entrada (`idx: 11`) | ✅ |
| `src/lib/integrations/evoCheckins.ts` | novo, 156 linhas | ✅ |
| `src/lib/integrations/evo.functions.ts` | **só acréscimo no fim** (a partir da linha 1273, +164) | ✅ |
| `src/routes/_authenticated/finance/integracao-evo.tsx` | 8 blocos, todos nos pontos declarados | ✅ |
| `src/integrations/supabase/types.ts` | regenerado | ✅ (declarado como não contando) |

⭐ **`evoScan.ts` não aparece no diff.** O arquivo declarado intocável — o que alimenta a
importação que abastece o DRE — não foi aberto. Nenhum arquivo fora da tabela; nenhum arquivo de
teste criado.

⭐ **A corrida da migration aconteceu e foi tratada.** Entre o prompt e a build, a conversa do
Legal gravou **duas** vezes (`6bc8551c` e `1121f172`) e levou a `0010_legal_perfil_e_limpeza`. O
agente usou a **0011** e disse qual usou, como o prompt mandava. **O aviso que eu pus por
precaução era necessário de verdade.**

#### O banco, medido — não lido no relatório

| | |
|---|---|
| `evo_checkin_dump` | existe, **17 colunas**, exatamente as especificadas |
| RLS | **ligada** |
| Policies na tabela | **1** |
| Índice único | `evo_checkin_dump_unit_id_hash_dedupe_key (unit_id, hash_dedupe)` ✅ |
| Índices de leitura | `(unit_id, checkin_date)` e `(aggregator, checkin_date)` ✅ |
| Linhas | **0** — nada importado ainda |
| Policies no schema | **154**, hash `710cf00bcb5be438a48fca8b5fd52254` |

**Teste do contrário: passou.** Recebíveis de agosto/2026 da Rio das Pedras continuam em
**1.675**; os totais de `evo_deposit_dump` (37.301) e `evo_sales_dump` (3.182) não se mexeram; as
policies dos dois dumps antigos estão idênticas.

#### 🔴 O defeito: a prova de completude compara o número errado

O servidor devolve `count: rows.length` — **só o que veio nesta chamada**. A tela compara esse
`count` com `totalApi`, que é o total **da janela inteira**:

```tsx
{!partial && totalApi != null && count !== totalApi && ( … "Faltou linha" … )}
```

Como o mês vem em três chamadas (a própria S341 calculou isso: ~127 requisições contra um
orçamento de 100s):

| chamada | `partial` | `count` | `totalApi` | tela |
|---|---|---|---|---|
| 1 | true | ~11.600 | 25.340 | nada |
| 2 | true | ~11.600 | 25.340 | nada |
| 3 | **false** | **~2.140** | 25.340 | 🔴 *"Faltou linha: o EVO diz 25.340, gravamos 2.140"* |

> **O alarme dispara exatamente no caminho de sucesso.** A verificação só está certa quando a
> janela cabe numa chamada — o caso que o próprio prompt disse que nunca acontece para um mês.

#### ⚠️ E o erro é meu, não do agente

O aceite do 54, item 2, diz: *"quando a importação não for parcial, o número de linhas gravadas
na janela tem de ser igual ao `totalApi`"*. **"Linhas gravadas" tem dois significados** — as
desta chamada e as que existem na janela — e eu não desambiguei. O agente implementou
literalmente o que eu escrevi, e **o meu próprio teste de aceite estava formulado em cima do
defeito**: rodá-lo não pegaria nada.

> ⭐ **A lição: aceite escrito com substantivo ambíguo não é aceite, é sorteio.** Onde houver dois
> números com o mesmo nome — "gravadas", "salvas", "total" —, o aceite tem de dizer **de onde sai
> cada um** (da resposta da chamada ou de um `count(*)` na tabela). Foi a segunda vez hoje que a
> precisão de uma palavra decidiu se um erro seria visto.

**O 54b já está escrito:** contar na tabela com `count: "exact", head: true` (a forma que o
`evoDumpStatus` já usa), devolver `totalNoBanco`, e comparar **esse** com `totalApi` — com o caso
contrário incluído (**"sobrou linha"**, se der maior, porque duplicata é problema diferente de
falta e a chave de dedupe nunca viu dado real). `null` não vira alarme nem vira ✅.

#### ⚠️ Três coisas menores, medidas antes de virarem acusação

1. **A policy nova é `to public`; as duas irmãs são `to authenticated`.** ⚠️ **Não é buraco, e
   conferi em vez de supor:** `is_approved(null)` devolve **false**, então `anon` não enxerga
   linha nenhuma; e o `grant` de `select` para `anon` **já existe igual** em
   `evo_deposit_dump`, `evo_sales_dump` e `banco_transacoes` (é o padrão do Supabase). É
   divergência de forma, não de efeito. **Fica anotado, não vira prompt.**
2. **`status: it?.status ?? null`.** Nos recebíveis o `status` é objeto (`status.name`). Se no
   check-in também for, o insert **falha alto** (coluna `text` recebendo objeto) — não é zero
   silencioso, mas é uma quebra possível na primeira importação. ⏳ Só a primeira importação diz.
3. **No diálogo, `salvas` é 0 fixo para check-in**, então ele sempre diz que o mês será apagado,
   mesmo na primeira vez. Cosmético; consertar direito exigiria mexer no `evoDumpStatus`, que
   estava fora do escopo — **o agente fez a coisa certa dentro do escopo dado.**

#### ⚠️ O que NÃO foi conferido, e por quê

- **Nada foi importado ainda** — a tabela tem 0 linhas. Logo as cinco medições que o aceite pede
  continuam **abertas**: filiais vistas pela chave, agregadores encontrados, valores de `status`,
  `total` × gravadas e colisão de hash.
- **Não abri o Care nem o hub com sessão.** Não entro na conta de ninguém. **Item em branco com a
  razão escrita, não ✅ de fé.**

#### Fica aberto

- ⏳ **Rodar o 54b antes da primeira importação** — senão o primeiro import mostra um alarme falso
  e a gente não aprende nada com ele.
- ⏳ ⭐ **A pergunta que a primeira importação responde:** a chave da Rio das Pedras enxerga uma
  filial ou três?
- ⏳ Publicar é decisão dele — o 54 está em pré-visualização.
- ⏳ Depois: o coletor de vendas de verdade (`/api/v2/sales` com `saleItens`) e o diagnóstico da
  Taipas zerada.
- ⏳ Tudo o que a S340 deixou aberto continua aberto.

