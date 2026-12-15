---
tipo: referencia
area: legal
---

# Gabarito do IPTU — lido de quatro documentos reais e conferido na fonte

**01/09/2026.** O par do `Gabarito_ACADEMIA_8_Campos_2026-08-26.md` e do
`Gabarito_FRANQUIA_Proposta_2026-09-01.md`. ⭐ **Diferença dos dois: este NÃO é proposta.** Ele foi
escrito a partir de quatro documentos que o Gustavo subiu e conferido contra a Secretaria Municipal
da Fazenda. Onde eu supus, está escrito que supus.

---

## 1. Os quatro documentos

**Todos os quatro são o MESMO formulário:** «IPTU - Notificação de Lançamento (2ª via)», Prefeitura
de São Paulo. Mesmo layout, mesmos campos, mesma ordem. ⭐ **Um gabarito só serve para os quatro —
e para os próximos.**

| | unidade | cadastro do imóvel | endereço | exercício · NL | total a pagar | 1ª prestação |
|---|---|---|---|---|---|---|
| 1 | **Aricanduva** | `148.043.0081-2` | AV RIO DAS PEDRAS, 1793 | **2025** · NL **02** | **R$ 69.746,00** | 09/05/2025 |
| 2 | **Rio das Pedras** | `116.278.0069-6` | AV RIO DAS PEDRAS, 341 — Jd Aricanduva | **2026** · NL 01 | **R$ 118.575,70** | 22/02/2026 |
| 3 | **Taipas** | `190.095.0042-9` | R JOÃO CORREA CASTRO, 11-15 — Jd Brasília Taipas | **2026** · NL 01 | **R$ 4.689,00** | 28/02/2026 |
| 4 | **outro imóvel** | `051.017.0065-7` | R IBITIRAMA, 1951 | **2025** · NL 01 | **R$ 34.249,30** | 10/02/2025 |

⚠️ **Os nomes das unidades e os endereços se cruzam:** a unidade chamada **Aricanduva** fica na
**Av Rio das Pedras, 1793**; a unidade chamada **Rio das Pedras** fica na **Av Rio das Pedras, 341,
no Jardim Aricanduva**. Quem for conferir isso de cabeça vai trocar as duas.

---

## 2. ⭐ A conciliação que já fecha, e a que não fecha

**Fecha:** o documento 2 traz **R$ 118.575,70**, e o cadastro de IPTU da ACADEMIA no M4 Finance tem
`meta.totalValue = 118575.7`. **Número contra número, exato.**

⚠️ **Não fecha o vencimento.** O papel diz **1ª prestação em 22/02/2026**; o cadastro tem
`meta.dueDay = 20`. **Dia 22 no documento, dia 20 no cadastro.**

⚠️ **E o número de parcelas NÃO está no documento.** A Notificação traz o total e o vencimento da
primeira prestação — mais nada. As **10 parcelas** do cadastro vêm da escolha de pagamento, e 10 é
**o máximo que o município permite**, não um dado deste papel.

> ⭐ **Consequência dura para o gabarito:** o leitor **não pode** prometer conferir
> `installments_total`. Ele confere **valor** e **vencimento da 1ª prestação**. O resto é decisão de
> pagamento, e mora só no Finance.

---

## 3. ⭐ O papel principal não é «carnê» — é a Notificação de Lançamento

3.1. **Nenhum dos quatro é carnê**, e a distinção é oficial. A Fazenda emite dois documentos
diferentes, com exigências diferentes:

| documento | o que é | o que exige para tirar 2ª via |
|---|---|---|
| **Notificação de Lançamento** | o documento que **lança** o imposto, com o demonstrativo inteiro | **Senha web** + SQL + ano + **CPF/CNPJ do solicitante** |
| **Boleto / guia de pagamento** | a guia de uma prestação, ou da cota única | acesso livre: **SQL + exercício + número da prestação** |

3.2. ⭐ **Isso resolve o problema da ACADEMIA que eu tinha levantado.** O contrato de locação diz que
a LOCADORA paga e manda boleto de reembolso — então o carnê nunca chega à academia. **Mas a
Notificação se tira em 2ª via a qualquer momento**: o documento 2 é exatamente isso. **A cadeia do
IPTU da ACADEMIA não nasce «sem principal».**

3.3. **Os papéis da categoria IPTU, propostos:**

| papel | o que é | principal? |
|---|---|---|
| **Notificação** | a Notificação de Lançamento do exercício | **sim** |
| **Boleto** | a guia da prefeitura, ou o de reembolso da locadora | não |
| **Comprovante** | comprovante de pagamento | não |
| **Anexo** | o resto | não |

3.4. ⭐ **A retificação é o «aditivo» do IPTU, e ela existe de verdade.** O documento 1 é **NL 02**
e traz a mensagem literal:

> *«RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25»*

**Dentro de um exercício pode haver NL 01, NL 02, …, e a de número maior cancela a anterior.** É a
mesma mecânica da cadeia contrato → aditivo, e o `NL` é o que ordena.

---

## 4. Contribuinte ≠ Solicitante, e os dois estão no papel

| | contribuinte (quem deve) | solicitante (quem tirou a 2ª via) |
|---|---|---|
| 1 · Aricanduva | CPF ‹CPF redigido› — ‹pessoa› | ‹pessoa› · CNPJ 10.849.935/0001-09 |
| 2 · Rio das Pedras | CNPJ 07.124.783/0001-64 — APIA INVESTIMENTOS E ADMINISTRAÇÕES LTDA | GEMINI ADMINISTRAÇÃO E PARTICIPAÇÕES LTDA · CNPJ 00.076.445/0001-55 |
| 3 · Taipas | CPF ‹CPF redigido› — ‹pessoa› | ‹pessoa› (o próprio) |
| 4 · Ibitirama | ⭐ **‹pessoa›** | ‹pessoa› · CPF ‹CPF redigido› |

⭐ **Nos quatro o contribuinte é o proprietário, não a M4.** Confirma, do lado do papel, o que a
cláusula do contrato de locação já dizia.

⭐ **O campo «Solicitante» existe porque a 2ª via exige identificar quem pediu** — é isso que a
Fazenda registra no rodapé. 🔴 **O leitor NÃO pode confundir os dois:** em três dos quatro
documentos o solicitante é uma pessoa diferente do contribuinte.

⚠️ **«INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL» é um valor de verdade, não falha de leitura.** O
leitor grava esse texto — **nunca `nao_encontrado`**, e nunca inventa um nome.

---

## 5. ⚠️ O «TOTAL A PAGAR» não é o imposto calculado

```
TOTAL DOS IMPOSTOS (D)+(E)  −  VALOR COMPENSADO E/OU CRÉDITO DA NF ELETRÔNICA  +  ATUALIZAÇÃO MONETÁRIA  =  TOTAL A PAGAR
```

| | imposto | compensado | total a pagar |
|---|---|---|---|
| 1 · Aricanduva | 77.605,40 | **7.859,32** | **69.746,00** |
| 2 · Rio das Pedras | 118.575,70 | 0,00 | 118.575,70 |

⭐ **É o TOTAL A PAGAR que o Finance compara.** Um leitor ingênuo pegaria o «imposto a pagar» do
bloco predial (77.605,40) e acusaria uma divergência de R$ 7.859,32 que não existe — o crédito da
nota fiscal eletrônica já foi abatido.

⚠️ **E há um terceiro valor possível, que o papel não mostra:** quem paga **à vista até o
vencimento tem 3% de desconto**. O valor efetivamente pago será 3% menor que o TOTAL A PAGAR — e a
conciliação vai acusar divergência que não é erro. **Está anotado, não resolvido.**

---

## 6. ⭐ A data do documento do IPTU não é o fecho — é o fato gerador

O «Degrau 0» ensinou o leitor a achar a data no **fecho** (`São Paulo, <data>`, antes das
assinaturas). **A Notificação não tem fecho nem assinatura.**

| | data de emissão | fato gerador | exercício |
|---|---|---|---|
| 1 | 23/12/2025 | 01/01/2025 | 2025 |
| 2 | 07/04/2026 | 01/01/2026 | 2026 |
| 3 | **01/09/2026** | 01/01/2026 | 2026 |
| 4 | 03/07/2025 | 01/01/2025 | 2025 |

⚠️ **A data de emissão é a da 2ª via, não a do lançamento** — a de Taipas foi emitida no mesmo dia
em que chegou aqui. **O que data o documento é o exercício, e o fato gerador é sempre 01/01 dele.**
O leitor do IPTU precisa de regra própria; a da locação não serve.

---

## 7. Os campos

### 7.1 Os 5 que a conciliação precisa

| # | campo | onde está | bate com |
|---|---|---|---|
| 1 | `exercicio` | cabeçalho, «EXERCÍCIO» | `extras.meta.ano` |
| 2 | `total_a_pagar` | «VALOR A PAGAR → TOTAL A PAGAR» | `extras.meta.totalValue` |
| 3 | `vencimento_primeira` | «DATA DE VENCIMENTO DA 1ª PRESTAÇÃO» | `meta.dueDay` + `start_month/start_year` |
| 4 | `cadastro_imovel` | cabeçalho, «CADASTRO DO IMÓVEL» | — (é a chave do imóvel) |
| 5 | `notificacao_numero` | cabeçalho, «NL» | — (ordena a cadeia) |

### 7.2 ⭐ O `cadastro_imovel` é o elo entre IPTU e locação — e tem formato conferível

O número é o **SQL — Setor, Quadra, Lote**: **11 dígitos**, escritos `999.999.9999-9`, sendo
**setor** (3) · **quadra** (3) · **lote** (4) · **dígito verificador** (1). **Os quatro documentos
casam com o formato**, o que dá ao leitor uma trava barata:

```
^\d{3}\.\d{3}\.\d{4}-\d$
```

⭐ **É um identificador único e oficial do imóvel** — melhor que o `tipo` (academia / estacionamento)
que o M4 usa hoje. Duas cadeias com o mesmo `cadastro_imovel` falam do mesmo prédio, **e nenhuma
precisa da outra para existir**: é exatamente «pode ligar o IPTU a uma locação, mas não
necessariamente».

### 7.3 Os 5 de identidade do imóvel

`endereco_imovel` · `contribuinte` · `solicitante` · `uso` (comercial / coml.-resid.) ·
`area_construida` e `area_terreno`.

### 7.4 Os de cálculo — ficha, não conciliação

`base_calculo` · `aliquota` · `imposto_calculado` · `valor_compensado` · `desconto_acrescimo` ·
`deducoes_acrescimos`. **Úteis para explicar um número que assustou; não alimentam o Finance.**

---

## 8. O que a fonte do município diz, e muda o que dá para prometer

Conferido em `prefeitura.sp.gov.br/web/fazenda`:

- **«Divida o valor em até 10 parcelas mensais, sem juros.»** ⭐ As 10 parcelas do cadastro são o
  **máximo do município**, não um dado do papel.
- **«Com desconto de 3% se pagar o valor total até a data de vencimento.»**
- **«O valor mínimo da parcela é R$ 50,00.»**
- **«Uma Notificação com o boleto para pagar à vista (com desconto) e o boleto da 1ª parcela.»**
  ⭐ Os boletos vêm **com** a notificação — sustenta o papel «Boleto» dentro da mesma cadeia.
- A emissão geral das notificações acontece **entre janeiro e fevereiro**.
- **`IPTU = (valor venal × alíquota) − benefícios`.**

### 8.1 Isenção e desconto automático — e uma linha que interessa direto ao estacionamento

- **Isento:** imóvel construído com valor venal até **R$ 150.000,00** (qualquer uso), ou residencial
  simples/médio até **R$ 260.000,00**. Um imóvel por contribuinte.
- **Desconto na base:** residencial de R$ 260 mil a R$ 390 mil → `780.000 − (2 × VV)`; outros
  construídos de R$ 150 mil a R$ 225 mil → `450.000 − (2 × VV)`. ⭐ **É a coluna
  «DESCONTO/ACRÉSCIMO» do demonstrativo** — e ela tem sinal: nos quatro documentos é positiva em
  três e **negativa em Taipas (−900,00)**. O leitor grava o sinal.
- 🔴 **«Estes benefícios não se aplicam a garagens ou estacionamentos comerciais.»** ⚠️ **O
  ESTACIONAMENTO da Rio das Pedras é exatamente isso** — ele nunca será isento, e os R$ 15.580,00 do
  cadastro são imposto cheio.
- **Limite de aumento anual, imóveis residenciais: 10%.** É a mensagem
  «LIMITE DE DIFERENCA NOMINAL - LEI 15.889/13» que aparece nos quatro. ⚠️ **O limite para
  não-residencial a página não publica — não sei, e não vou chutar.**

### 8.2 ⚠️ A alíquota: o que eu medi e o que eu não sei

**Nos quatro documentos a alíquota é `0,015`** — 1,5% —, e **os quatro são de uso não-residencial**
(«comercial» em três, «coml./resid.» em Taipas). ⚠️ **A página oficial de cálculo dá a fórmula mas
não publica a tabela de alíquotas**, então **a alíquota residencial eu não confirmei na fonte e não
afirmo aqui.**

---

## 9. ⏳ O que este gabarito NÃO responde

- ⏳ **O IPTU dos ESTACIONAMENTOS não chegou** — esqueceram de mandar. O cadastro no Finance diz
  **R$ 15.580,00** e nenhum dos quatro documentos tem esse valor. **Fica para depois, por decisão.**
- ⚠️ **Aricanduva e Taipas não têm cadastro de IPTU no M4 Finance** — a tabela `extras` só tem as
  duas linhas da Rio das Pedras. Os documentos 1, 3 e 4 **não têm com o que conciliar** hoje.
- ⚠️ **Os documentos 1 e 4 são do exercício 2025.** Só o 2 e o 3 são do corrente.
- ⚠️ **O «outro imóvel» (R Ibitirama, 1951) não é unidade nenhuma do M4.** Onde ele entra — se
  entra — é decisão do Gustavo.
- ⚠️ **Nenhum dos quatro é o boleto de reembolso da locadora**, que é o documento que a ACADEMIA
  realmente recebe segundo a cláusula do contrato. **Esse ainda não vi.**
- ⚠️ **Nos quatro o «CÁLCULO DO IMPOSTO TERRITORIAL» está zerado**, porque os quatro são
  construídos. **Um terreno sem construção preencheria o bloco (C)/(E) e deixaria o predial vazio**
  — o formulário prevê os dois. ⚠️ **É leitura da estrutura do formulário, não um caso medido.**
- ⚠️ **Nos quatro a «FRAÇÃO IDEAL» é 1,0000.** Uma unidade dentro de condomínio traria fração menor.
  **Também não medido.**

---

## 10. Fontes

- [Orientações para o Pagamento do IPTU](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/25039)
- [Emissão de 2ª Via do IPTU](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/2452)
- [Isenção e Desconto do IPTU](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/29310)
- [Entenda o Cálculo do IPTU (regras a partir de 2026)](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/2456)
- [Localização do Número do Cadastro do Imóvel](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/2472)
- [Tutorial do SQL no GeoSampa](https://download.geosampa.prefeitura.sp.gov.br/PaginasPublicas/downloadArquivo.aspx?orig=DownloadTutorial&arqTipo=TUTORIAL&arq=Tutorial_SQL_GeoSAMPA.pdf)
- [Calendário da Notificação IPTU 2026](https://prefeitura.sp.gov.br/web/fazenda/w/servicos/iptu/30619)

