---
data: 2026-09-01T20:35:00Z
titulo: Eu comparei a coluna errada e disse que a auditoria de preco deu limpa — deu 628 contratos abaixo da tabela, R$ 9.859 por mes
estado: MEDIÇÃO; CORREÇÃO de um registro meu de 20 minutos antes
---

⚠️ **Este arquivo corrige o `2026-09-01_2015_tabela-de-planos-e-auditoria-de-preco-limpa.md`.**
O título daquele arquivo está errado e a conclusão dele também.

#### 🔴 O erro

Eu escrevi, com tabela e tudo: *"nenhum preço de contrato divergiu do preço de tabela — a suspeita
de preço editado no balcão não se sustenta"*. **Comparei `item_value` com o `valor` da tabela e deu
1.681 de 1.681 iguais.**

**O `item_value` é o preço de tabela ecoado dentro da venda.** Comparar um com o outro é comparar o
número com ele mesmo. **A conferência não deu limpa: ela não foi feita.**

⚠️ **E eu tinha escrito a ressalva certa no mesmo arquivo** — *"não consigo descartar que o
`item_value` seja derivado da tabela pela própria API; nesse caso o casamento seria tautológico"*.
Escrevi a dúvida e mesmo assim mantive o título afirmativo. **Ressalva não desfaz manchete.**

#### ⭐ Onde mora o preço praticado

Num plano recorrente há **três** valores, e confundi-los muda a resposta:

| | |
|---|---|
| `valor` (tabela de planos) | o preço do cadastro |
| `sale_value` | o que o aluno pagou no ato |
| **`value_next_month`** | **o que ele passa a pagar todo mês** |

**A conferência de preço é `value_next_month` contra `valor`.** Foi o Gustavo que abriu o caminho
ao pedir a lista dos 32: montando as linhas, a coluna "próximo mês" apareceu variando — 89, 109,
69 — num plano de tabela 139. **O erro só apareceu porque ele pediu o detalhe.**

#### O resultado de verdade — julho/2026, Rio das Pedras

| Plano | Tabela | Praticado | Contratos | Diferença/mês |
|---|---|---|---|---|
| START RECORRENTE MENSAL | 139 | **129** | **465** | R$ 4.650 |
| START RECORRENTE MENSAL | 139 | **89** | **46** | R$ 2.300 |
| START RECORRENTE MENSAL | 139 | **109** | **34** | R$ 1.020 |
| START RECORRENTE MENSAL | 139 | 69 | 1 | R$ 70 |
| PLUS RECORRENTE MENSAL | 179 | **159** | **76** | R$ 1.520 |
| PLUS RECORRENTE MENSAL | 179 | 149 | 5 | R$ 150 |
| PLUS RECORRENTE ANUAL | 159 | **0** | 1 | R$ 159 |
| START RECORRENTE ANUAL | 129 | 139 | 1 | −R$ 10 (acima) |
| *(demais, no preço de tabela)* | | | 870 | R$ 0 |

**628 de 1.499 contratos recorrentes abaixo da tabela — R$ 9.859 por mês.**

#### ⭐ O que faz disso auditoria, e não fofoca

**Vender abaixo da tabela não é irregularidade.** Campanha, retenção, corporativo e renegociação
aparecem exatamente assim. O que chama atenção **não é o desconto: é o formato dele.**

> **Os valores não estão espalhados. São poucos preços exatos e repetidos** — 139 vira 129, 109, 89
> ou 69; 179 vira 159 ou 149. **Desconto ad hoc produz números espalhados; degrau produz repetição.**
> Preço em degraus significa que existe uma regra em algum lugar que a tabela de planos não
> registra. A pergunta é qual é a regra, quem pode conceder cada degrau, e se há registro de
> autorização.

#### Por vendedor — o contraste, e o cuidado

Entre os 23 vendedores com 5+ contratos: **611 de 1.470 abaixo da tabela (41,6%)**.

- **SUPORTEEVO: 238 contratos, 88,7% abaixo, R$ 3.890/mês.** ⚠️ Não é pessoa — é a conta de suporte
  da fornecedora. Quase tudo no mesmo dia. **Tem cara de carga em lote**, e é a primeira coisa a
  descartar antes de olhar qualquer pessoa.
- **100% abaixo:** LEILA (22/22), GEOVANNA MORENA (18/18), YURI (17/17), RUAN (9/9), REBECA (45/46).
- **0% abaixo:** JULIA SILVA (**90 contratos**), GABRIELA ANTUNES (43), KEILA SANTOS (11).

⚠️ **Percentual alto é pergunta, não acusação.** Quem atende só o canal de campanha vai dar 100%
por construção. **O contraste entre JULIA com 90 a preço cheio e LEILA com 22 todos abaixo é o que
merece a pergunta** — não a conclusão.

#### A entrega

`Conferencia_Preco_Julho_RDP.xlsx`, quatro abas: **Leia primeiro** (método e o que NÃO é
conclusão), **Preços praticados** (os degraus), **Por vendedor**, **Primeira cobrança** (os 32 que
o Gustavo pediu). A coluna **"Explicação" está em branco de propósito** — é para quem conhece a
regra comercial preencher.

#### ⭐ A lição, e é a terceira vez hoje com a mesma forma

Wellhub sem repasse em ARI/TAI · a curva do `evo_sales_dump` · e agora esta. **Medição certa,
coluna errada.** As três vezes o SQL estava correto e a leitura não.

> **O que muda daqui pra frente: antes de dizer que uma conferência "deu limpa", eu tenho de
> mostrar qual seria o caso positivo.** Se eu não consigo descrever a linha que apareceria quando
> houvesse problema, é sinal de que estou comparando um número com ele mesmo. Neste caso: *"apareceria
> um contrato cujo valor recorrente é menor que o da tabela"* — e bastava perguntar isso para ver
> que eu não estava olhando `value_next_month`.

#### Fica aberto

- ⏳ ⚠️ **Estes números não estão líquidos de cancelamento** — `removed` volta vazio da API.
- ⏳ A tabela de planos foi lida em 01/09 e as vendas são de julho: se houve reajuste no meio, a
  comparação distorce. O catálogo versionado passa a responder isso a partir de agora.
- ⏳ Fazer o mesmo em agosto, e nas outras duas unidades.
- ⏳ Isso tem de virar tela, não planilha avulsa — foi o próprio Gustavo quem disse:
  *"é exatamente essas coisas que vamos auditar"*.
- ⏳ 38 linhas de lixo em `evo_venda_dump`; apagar o `Documento_Bruto_Cap5.md`.
