---
tipo: referencia
area: evo
---

# EVO API — o que dá para importar (20/08/2026)

> Levantamento pedido pelo Gustavo depois que a paginação foi consertada e a importação de
> julho passou de 50 para 1.732 recebíveis.
>
> **Ressalva de método, na frente:** o swagger da EVO veio truncado na leitura. Os grupos de
> A a C estão conferidos linha a linha; do grupo *Employees* em diante a leitura é menos
> confiável e está marcada como **a confirmar**. E o que importa de verdade não é o que a API
> tem — é **o que a W12 liberou para a chave de vocês**. Quem responde isso é o botão
> *Diagnóstico completo* da tela de Integração, que testa os endpoints com a chave real.

---

## 0. As regras do jogo

| | |
|---|---|
| Base | `https://evo-integracao-api.w12app.com.br` |
| Autenticação | Basic, `DNS:secret_key` |
| Chave | uma por unidade — mas as três usam o **mesmo DNS** (`gavioes`) |
| Rate limit | **40 requisições/minuto por credencial** — as três unidades dividem o mesmo balde |
| Página | **teto de 50 itens**, medido hoje. Pedir mais não adianta |
| Orçamento por chamada | 100 s; acima disso a varredura volta `parcial` e continua depois |

Um mês de uma unidade custa ~39 requisições. Três unidades no mesmo balde, a 35 req/min,
dá ~3,5 minutos de relógio só de espaçamento para fechar um mês da rede.

---

## 1. O que já entra hoje

| Endpoint | Filtro | Cai em | Estado |
|---|---|---|---|
| `GET /api/v1/receivables` | `receivingDate` | `evo_deposit_dump` | **No ar.** Julho/RDP: 1.732 recebíveis, R$ 223.762,97 bruto |
| `GET /api/v1/receivables` | `registrationDate` | `evo_sales_dump` | **No ar.** Julho/RDP: 1.871 linhas |
| `GET /api/v1/configuration` | — | nada | usado só para testar a conexão |

O mesmo endpoint, lido por duas datas diferentes: `receivingDate` é **caixa** (quando o
dinheiro entrou), `registrationDate` é **competência** (quando a venda foi registrada). É a
mesma distinção que a integração bancária vai enfrentar.

Da varredura de julho da RDP: 1.885 vieram da API, 1.732 gravados, descartados 88 sem status
recebido, 88 cancelados e 65 de outra filial. A filial 54 responde por 1.820 — o palpite do
código estava certo e agora está cadastrado.

---

## 2. O que a API oferece e nós não usamos

> ### RESPOSTA DEFINITIVA — 20/08, diagnóstico completo rodado na RDP
>
> **Doze de doze endpoints responderam 403.** `configuration`, `members`, `sales`, `prospects`,
> `entries`, `employees`, `activities`, `invoices`, `bank-accounts`, `payables`, `membership` e
> `accessControl/turnstiles`. **A chave só tem permissão para `receivables`.**
>
> Nada abaixo é importável hoje. E **403 é permissão, não ausência** — quem libera é a W12, do
> lado deles, sem uma linha de código do nosso. É pedido de suporte.
>
> Sintoma revelador: até o `/configuration`, o endpoint mais elementar da API, voltou 403. A
> chave não está com permissões faltando aqui e ali — ela foi criada com **perfil restrito a
> recebíveis**. O pedido à W12 é de ampliação de perfil, não de doze liberações separadas.
>
> Detalhamento de cada recurso e a ordem do pedido: PDF `EVO_API_endpoints_negados.pdf`,
> entregue em 20/08.
>
> **A consequência prática:** em vez de bater em doze portas fechadas, minerar a única aberta.
> O recebível cru traz ~30 campos e a importação guardava 13. Estavam sendo descartados, em
> cada uma das 1.732 linhas: `bankAccount` (a conta que recebeu — "Santander"), `competenceDate`,
> `saleDate`, `pixOrigin` (que responde de graça a pergunta do PIX), `fees`, `cardAcquirer`,
> `cardFlag`, `idSale` e o número da parcela. Colunas criadas em 20/08, mais `raw` jsonb para
> não precisar reimportar tudo de novo na próxima descoberta.


### 2.1 Financeiro — é aqui que está o dinheiro

| Endpoint | O que deve trazer | Por que interessa |
|---|---|---|
| `GET /api/v1/payables` | contas a pagar | **Candidato a resolver a pendência mais antiga do Finance**: "acesso às despesas lançadas no EVO". Se existir e vier preenchido, a despesa deixa de ser 100% digitada à mão. *A confirmar.* |
| `GET /api/v1/entries` | **provavelmente ENTRADAS DE CATRACA, não lançamentos financeiros** | Correção feita em 20/08: a tela do EVO chama-se literalmente *Controle de entradas*, e "entries" quase certamente são as passagens pela catraca. Se for, este é o endpoint dos **check-ins TotalPass/GymPass** e da auditoria de liberações (item 5), não de despesa. **A confirmar no Diagnóstico.** |
| `GET /api/v1/invoices` | notas fiscais | Amarra faturamento a documento fiscal — útil para a contabilidade, não para o DRE gerencial. |
| `GET /api/v1/bank-accounts` | contas bancárias cadastradas no EVO | Diz **em qual conta** cada recebimento cai. É a ponte natural entre o EVO e a conciliação bancária. |
| `GET /api/v1/sales` | vendas (o contrato de venda) | Diferente de recebível: uma venda parcelada em 12× é 1 venda e 12 recebíveis. Serve para ticket médio e para entender a composição. |

### 2.2 Indicadores da unidade — o documento pede isso no resumo do investidor

| Endpoint | O que deve trazer |
|---|---|
| `GET /api/v1/members` | alunos: ativos, inadimplentes — os dois números que o resumo do investidor pede |
| `GET /api/v1/membership` | planos contratados |
| `GET /api/v1/activities` · `/activities/schedule` | aulas, grade, ocupação |
| `GET /api/v2/accessControl/turnstiles` · `POST /accessControl/entryAuthorize` | catracas — o caminho dos **check-ins TotalPass/GymPass** |
| `GET /api/v1/prospects` | leads |
| `GET /api/v1/employees` | quadro de funcionários |

### 2.3 Operacional — provavelmente fora do Finance

`carts` (carrinho de compra), `voucher`, `workout` (treinos), `appointments` (agendamentos),
`notifications`, `services`. Nada disso vira número de DRE.

---

## 3. As três perguntas que o levantamento abriu

**1. Cadê o PIX?** A composição de julho da RDP é 92% cartão de crédito, R$ 6.988 de débito,
R$ 6.482 de depósito, R$ 40 de dinheiro — e **zero PIX**. Ou o PIX está classificado como
"Deposit" no EVO, ou ele não passa pelo EVO. Antes de usar esse total como faturamento no DRE
é preciso saber qual dos dois: no segundo caso, ainda falta uma fatia.

**2. `payables` existe para a chave de vocês?** É a diferença entre continuar digitando toda
despesa à mão e importar. O *Diagnóstico completo* testa 10 endpoints hoje e **`payables` não
está na lista** — é uma linha para acrescentar.

**3. Aricanduva e Taipas usam qual filial?** `evo_branch_id` está nulo nas duas e o código
roda no palpite (14 e 13). Rodar a importação delas resolve sozinho: a linha "Filiais
encontradas" denuncia o número certo.

---

## 4. O que fazer a seguir — revisado depois do 403

1. **Pedir à W12 a ampliação do perfil da chave.** É o único caminho para despesa, alunos e
   check-ins. Ordem de prioridade no PDF: `payables`+`entries`, depois `members`, depois
   catracas, depois `sales`+`membership`.
2. **Rodar a importação de julho em Aricanduva e Taipas** — fecha o mês da rede e revela as
   filiais das duas (`evo_branch_id` está nulo nelas; a RDP já foi cadastrada com 54, medido).
3. **A pergunta do PIX se resolve sozinha** na próxima importação, agora que `pix_origin` é
   gravado. Se vier sempre nulo, PIX não passa pelo EVO — e aí falta uma fatia do faturamento.
4. **GymPass e TotalPass nunca virão do EVO.** Elas pagam por repasse mensal, não recebível a
   recebível. Continuam manuais — não é configuração faltando, é o desenho do negócio. Junho da
   RDP: R$ 129.867,22 + R$ 128.648,76 = **R$ 258.515,98**, mais da metade da receita da unidade.

---

---

## 5. Guardado para depois — liberação de catraca sem autor

Levantado pelo Gustavo em 20/08 e **parado de propósito** para não atropelar o que estava em
andamento. Fica registrado porque é um achado de controle interno, não uma ideia de recurso.

Na tela *Controle de entradas* do EVO, as passagens aparecem com o dispositivo usado —
**Facial** (o aluno se identificando sozinho) ou **Teclado** (intervenção humana). O caso que
motivou a conversa: três entradas no mesmo minuto, por teclado, na conta genérica
`SUPORTEEVO`, com **"Liberado por: –"**.

**Liberação manual existe e é legítima** em várias situações. **Essa, especificamente, não é
permitida** — palavras do Gustavo. E o problema não é a liberação: é que o registro **não tem
autor**. Não dá para auditar o que não foi gravado.

Volume de referência: 924 entradas num único dia na Rio das Pedras. Quantas foram por teclado
sem autor é **desconhecido** — é a primeira medição a fazer, e ela decide o tamanho do
problema: três é um caso, oitenta é vazamento de receita.

**A pergunta mais barata, antes de qualquer construção:** a W12 permite desativar a conta
compartilhada e exigir login individual na liberação manual? Se permitir, o campo "Liberado
por" para de vir vazio e metade do problema morre sem uma linha de código.

**Se for construir**, o desenho conversado foi: sincronizar as entradas do dia, separar o
excepcional (teclado/sem autor) do normal (facial), e pedir do consultor quem liberou e por
quê, com prazo até o fim do turno seguinte, subindo para o gerente quando vencer. O valor
está no **padrão de reincidência**, não na linha isolada. É o mesmo fluxo "registra → aprova"
que o Care já tem pronto.

**Não é módulo do Finance** — decisão do Gustavo, e está certa: o Finance responde "quanto
entrou", isso responde "quem deixou entrar". Candidato natural é o **M4 Human**.

**Aberto:** se esse log sai pela API ou só pelo botão de exportar da tela. Se for só
exportação, a ferramenta nasce com importação de arquivo, como o leitor de PDF do banco.

**Cuidado de método registrado:** é uma ferramenta que acusa pessoas. Anunciada, protege o
consultor honesto, que passa a ter registro do que fez. Silenciosa, vira vigilância e
envenena a equipe. A diferença está em como for apresentada no primeiro dia.

---

*Levantado em 20/08/2026. Fontes: swagger público da EVO API, a lista de endpoints que o
próprio app já testa em `evoTestConnection`, e a medição de julho/2026 da RDP.*

