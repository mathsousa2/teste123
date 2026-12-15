---
data: 2026-09-02T10:40:00Z
titulo: BANCO x EVO — o grao da comparacao, e os dois ganchos de automacao que ja existem no schema e estao vazios
estado: DESENHO; leitura de schema e medicao, nenhum codigo
---

Gustavo mandou a tela `/finance/conciliacao?de=integracao-banco` e propôs o fluxo:

> *"no banco já temos essa opção de lançar no DRE através da conciliação. no EVO não temos essa
> opção. e o certo depois seria ter BANCO × EVO / e pensar em BANCO × EVO (deram o mesmo número:
> lança automático no dre), (Divergem → Aponta → Confere/altera → Lança no DRE)"*

⭐ **O fluxo está certo.** O que segue é o que falta decidir para ele existir.

#### ⭐ Correção de uma coisa que eu disse ontem: o banco está mais construído do que eu descrevi

`banco_conciliacoes` já tem, no schema: `transacao_id`, `row_id` (a linha do DRE),
`competencia_ano`/`competencia_mes` **por lançamento**, `automatica boolean`, `confianca numeric`,
`confirmada_por uuid`, `destino`, `label`, `lote_id`, `substitui_fixa`, `notas`.

**O gancho do "lança automático" já está desenhado. A tabela tem 0 linhas.**

⭐ **É a segunda vez:** `monthly_entries` tem `origem`, `origem_ref`, `valor_origem`,
`ajuste_motivo` — também nunca usados, 66 linhas com `origem` nulo. **O sistema foi desenhado
para automação duas vezes e as duas ficaram vazias. Não falta desenho; falta a primeira linha.**

E a própria tela diz: *"Classificar aqui ainda não muda nenhum número do DRE. A ligação é a
próxima etapa."*

#### O DRE já nasce orçado — a classificação troca estimativa por fato

O rodapé mostra **Despesa R$ 282.710,05** com todas as linhas em R$ 0,00. Esse número **não vem
dos 384 lançamentos**; vem de `extras` (59 registros na RDP, ativos em agosto):

| kind | n | valor |
|---|---|---|
| financiamento | 9 | R$ 171.256,00 |
| investimento | 9 | R$ 68.630,28 |
| locacao | 2 | R$ 50.000,00 |
| iptu | 2 | R$ 13.415,57 |
| fixa | 9 | R$ 6.884,87 |
| despesa | 4 | R$ 4.185,86 |

⚠️ Soma R$ 314.372,58, e a tela mostra R$ 282.710,05 — **não conferem, e eu não sei por quê
ainda** (pode ser filtro de `end_year/end_month` ou `kind` excluído). Fica anotado.

⭐ **Leitura do desenho** (pelo nome da coluna `substitui_fixa`, a confirmar): o DRE nasce com o
orçado dos `extras`, e o lançamento classificado **substitui** a estimativa pelo realizado.
**Isso é melhor do que eu tinha entendido — não é preencher do zero.**

#### 🔴 O alerta principal: BANCO × EVO só fecha em regime de caixa

O extrato é caixa por natureza. O EVO tem duas datas. Medido na RDP, agosto:

| | |
|---|---|
| recebíveis por `receiving_date` | **R$ 216.073,33** |
| recebíveis por `competence_date` | **R$ 12.014,48** |

> 🔴 **Comparar banco contra competência dá ~18× de divergência todo mês, e nenhuma é erro.**
> A regra *"bateram → lança automático"* **só é válida contra `receiving_date`.**
> A competência é outra coluna do DRE, e o extrato não a confere — quem confere competência é a
> auditoria (venda × plano × contrato), não o banco.

#### ⭐ "Deram o mesmo número" precisa de um grão, e escolher o grão é a decisão

Em agosto na RDP: **1.675 recebíveis** contra **65 depósitos de cartão** no extrato.
**Nunca vão bater um a um.** Três grãos possíveis:

| grão | serve para | existe? |
|---|---|---|
| **célula** (linha do DRE × mês × unidade) | é o que o DRE precisa; é onde a regra do Gustavo funciona | sim |
| **lote** (dia × adquirente) | dar **endereço** à divergência, para o "aponta" | sim |
| **item** (1:1) | conferência fina | **só em PIX, dinheiro e boleto — em cartão não existe** |

#### A tela do EVO não é cópia da tela do banco

No banco um humano lê *"PIX ENVIADO — COLD HOME AR CONDICIONADO"* e sabe a linha.
No EVO, `description` é **só a forma de pagamento** — "Cartão de Crédito 1/1" aparece 1.481 vezes
em agosto. **Não diz o produto.** O produto vem pela venda.

Medido: **os 1.675 recebíveis de agosto da RDP têm todos `id_sale`.**
⚠️ **Mas só 1.387 (83%) têm a venda no nosso dump. Faltam 288, R$ 34.182,62 (15,8% do valor)** —
são vendas anteriores a julho, fora da janela coletada.

⚠️ **Erro meu evitado por pouco:** escrevi `id_sale in (select id_sale from evo_sales_dump)` e o
Postgres devolveu **1.675 de 1.675**. `evo_sales_dump` **não tem coluna `id_sale`** — é um dump de
recebíveis (`id_receivable`), apesar do nome. O Postgres ligou o `id_sale` do subselect à tabela
**de fora**, virando `id_sale in (id_sale)`, sempre verdadeiro. **Eu ia declarar cobertura de 100%.**
Refeito com `left join` explícito: **83%.**

⭐ **Consequência:** a tela do EVO é **um mapa de "produto → linha do DRE"** (poucas regras,
cobrem 37.301 recebíveis) mais uma fila de exceções — não uma classificação item a item.
**E depende de coletar vendas para trás.** Isso sim é endpoint.

#### Duas coisas que o fluxo precisa e que ainda não têm forma

1. ⭐ **Divergência tem que ser objeto, não cor:** *aberta → conferida → resolvida com motivo*.
   **E o motivo vira a regra do mês seguinte.** Número vermelho na tela ninguém trata.
2. ⚠️ **Tolerância é decisão do Gustavo, não minha.** Cartão de agosto na RDP: EVO R$ 208.344,06 ×
   extrato R$ 208.189,39 = **R$ 154,67 (0,07%)**. Tolerância zero → nada lança sozinho nunca.
   **Eu não escrevo definição financeira; ele decide por linha e a decisão fica escrita.**

#### Ordem proposta

1. **Ligar a classificação ao DRE** — a etapa que a própria tela declara faltando. Sem ela o resto
   não tem destino.
2. **Classificar agosto da RDP à mão**, com `automatica=false`. É a base de treino das regras.
3. **Coletar vendas para trás na RDP** — as 288 sem venda.
4. **Lado EVO:** mapa produto → linha, gravando `origem`/`origem_ref`/`valor_origem`.
5. **Só então BANCO × EVO por célula, em caixa.**

#### Fica aberto

- ⏳ Por que a tela mostra R$ 282.710,05 e os `extras` somam R$ 314.372,58.
- ⏳ Confirmar o que `substitui_fixa` faz de fato (li pelo nome).
- ⏳ Gustavo definir o que cada linha do DRE recebe — **eu não escrevo definição financeira**.
- ⏳ Migração de ARI e TAI para o Santander; até lá, só a RDP tem DRE e auditoria de verdade.
