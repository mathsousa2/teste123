---
tipo: referencia
area: legal
---

# Auditoria dos 10 contratos reais — o que os documentos dizem

**25/08/2026.** Lidos os documentos da pasta `Downloads/Contratos` do Gustavo.
8 dos 10 lidos página a página; 2 pendentes (`MF63 Contrato escaneado`,
`contrato escaneado`). Complemento de `Leitor_de_Contratos_Documento_Vivo.md`.

> **Tudo aqui é leitura de documento, não dedução.** Onde o documento é ambíguo,
> está escrito que é ambíguo. Nada foi confirmado com advogado.

---

## 0. Os três fatos que mudam o projeto

**1. Nenhum dos 10 tem camada de texto.** `pdftotext` devolve **zero caractere**
em todos, nas 104 páginas. São digitalizações e PDFs com fonte não extraível.
O protótipo assumia PDF nativo — **a premissa está errada**. O leitor é, na
prática, um leitor de imagem: OCR ou modelo de visão, sempre.

**2. Os dois cadastros de locação da RDP divergem materialmente dos contratos.**
Não é detalhe de centavo. É prazo errado em 5 anos num, e carência mais
escalonamento inteiros faltando no outro.

**3. O erro que eu inventei no protótipo existe de verdade.** Escrevi um contrato
fictício com "R$ 42.000,00 (quarenta e dois mil e quinhentos reais)" para
demonstrar a conferência de extenso. O contrato do estacionamento da X4 traz,
na Cláusula 3ª: **"R$ 5.000,00 (seis mil reais)"**.

---

## 1. Mapa dos documentos

| Arquivo | Pgs | O que é | Imóvel | Locador |
|---|---|---|---|---|
| `Contrato Locacao - RDP` | 18 | Contrato **com Quadro Resumo** | Av. Rio das Pedras, **341** | APIÁ Investimentos |
| `Aditivo - RDP` | 5 | Aditivo de 05/05/2025 ao acima | idem | idem |
| `Contrato Locacao Estacionamento - RDP n° 262` | 8 | Contrato | Av. Rio das Pedras, **262** | Espólio de Antonio Alfaro Lozano |
| `Contrato Locacao - Taipas` | 10 | Contrato de 2020 (+ requerimento de averbação) | R. João Correa de Castro | José Maria Nogueira |
| `Renovacao - Contrato Taipas` | 5 | Renovação de 2025 | idem | idem |
| `Averbacao taipas` | 14 | **Certidão da matrícula 14.921** + IPTU + recibo do cartório | idem | — |
| `CONTRATO DE LOCAÇÃO PARA FINS COMERCIAIS` | 7 | Contrato de estacionamento | Av. Dep. Cantídio Sampaio, 4.900 | Antonio Alves de Souza |
| `MF63 - ADITIVO DE CONTRATO - assinado` | 5 | Aditivo de 2026 (AludeSign) | Av. Rio das Pedras, **1.793** | MFL Participações |
| `MF63 Contrato escaneado` | 19 | contrato original do MF63 | idem | idem |
| `contrato escaneado` | 13 | a identificar | — | — |

**Cinco imóveis, cinco locadores diferentes, quatro locatários diferentes.**
Locatários: Cláudio Vilas Boas (PF), Academia Rio das Pedras LTDA,
Academia X 4 LTDA, Leandro Carmora Moreira (PF), Carlos Manuel + Cláudio (PF).
O grupo aluga como PF em três dos cinco.

---

## 2. RDP · ACADEMIA — contrato + aditivo × cadastro

### 2.1 O que o contrato diz

`INSTRUMENTO PARTICULAR DE CONTRATO DE LOCAÇÃO COMERCIAL`, com **QUADRO RESUMO**
(o formato que a pesquisa previu). Rodapé em toda página: *"…- Av. Rio das
Pedras, 341"*.

| Item do QR | Conteúdo |
|---|---|
| 1 · Partes | **LOCADORA APIÁ INVESTIMENTOS E ADMINISTRAÇÕES LTDA**, CNPJ **07.124.783/0001-64**, NIRE 35.219.495.750 · **LOCATÁRIO: Cláudio Vilas Boas (pessoa física)** · Caucionantes: Carlos Manuel da Mota Moreira e Zoraide Carmona Moreira (casal) |
| 2 · Garantia | **CAUÇÃO EM IMÓVEL** — apto 94-B, Ed. Canário, R. Tuiuti 589, **matrícula 204.507, 9º CRI** |
| 3 · Imóvel | Av. Rio das Pedras, 341, Jd. Aricanduva — **matrícula 209.852, 9º CRI**, contribuinte 116.278.0069-6 |
| 4 · Prazo | **60 meses, de 11/11/2024 a 11/11/2029** |
| 5 · Aluguel | **R$ 38.000,00 (trinta e oito mil reais)** — extenso confere |
| 6 · Vencimento | **todo dia 12**, mês subsequente ao vencido, por boleto |
| 6.1 · Carência | **5 meses, de 11/11/2024 a 11/05/2025**; integral a partir de 12/05/2025 |
| 7 · Reajuste | **Anual, IGP-M/FGV** acumulado dos 12 meses anteriores |

**Aditivo de 05/05/2025** altera o item 6.1 e cria carência gradativa:
**11/05/2025 → R$ 12.000 · 11/06/2025 → R$ 30.000 · 11/07/2025 → R$ 34.000 ·
a partir de 11/08/2025 → R$ 38.000 integral.**

### 2.2 Contra o cadastro do Finance

| Campo | Cadastro | Contrato | Consequência |
|---|---|---|---|
| Início | **Out/2024** | **11/11/2024** | um mês a mais no DRE |
| Fim | **Set/2029** | **11/11/2029** | **2 meses a menos** ≈ R$ 76.000 fora da projeção |
| Valor | R$ 38.000 | R$ 38.000 ✔ | — |
| **Carência** | **não existe** | **5 meses a R$ 0** | ≈ **R$ 190.000 a 228.000** lançados a mais |
| **Escalonamento do aditivo** | **não existe** | 12.000 / 30.000 / 34.000 | **R$ 38.000** lançados a mais |
| Reajuste | não existe no modelo | **IGP-M, aniversário novembro** | valor envelhece em silêncio |
| Vencimento | não existe no modelo | **dia 12** | o extrato mostra dia 15 |

> **Ordem de grandeza da distorção: R$ 266.000 a R$ 304.000** em aluguel lançado
> sem obrigação contratual correspondente, entre out/2024 e jul/2025 — nas
> competências em que o DRE tiver sido preenchido a partir do cadastro.

### 2.3 Três coisas que o contrato revela e o cadastro não comporta

**a) A carência não cobre o IPTU.** Cláusula 3ª d): os pagamentos de IPTU são
feitos pela LOCADORA e reembolsados por boleto, **"não sujeitos à carência que
recai sobre os cinco primeiros meses"**, primeira parcela vencendo **22/02/2025**.
Ou seja: durante a carência **não havia aluguel, mas havia IPTU**. Se o Finance
não tem uma linha de IPTU para este imóvel, faltou despesa exatamente nos meses
em que sobrou aluguel.

**b) O primeiro reajuste caiu num IGP-M negativo.** Aniversário em **novembro**.
Em **nov/2025 o IGP-M acumulado 12 meses foi −0,11%**. O contrato **não tem
cláusula de trava** para variação negativa. Logo, ou o aluguel deveria ter caído,
ou as partes ignoraram o reajuste. O próximo aniversário é **nov/2026 — daqui a
dois meses e meio**, e desta vez o índice tende a positivo (+2,76% em jul/2026).

**c) Divergência entre o contrato e o próprio aditivo.** O contrato diz carência
"de 5 (cinco) meses… **término em 11/05/2025**" — que são 6 meses. O aditivo diz
"5 (cinco) meses… **término em 11/04/2025**". **Um mês de diferença entre dois
instrumentos da mesma cadeia.** É o tipo exato de conflito que o leitor tem que
apontar em vez de escolher.

**d) Caução em bem imóvel.** O art. 38, §1º exige **averbação à margem da
matrícula do imóvel dado em caução** (aqui, a 204.507). Não há prova disso nos
documentos enviados. Sem averbação, a garantia real fica frágil.

**e) Cláusula 3ª c) manda o locatário pagar "fundo de reserva".** Constituição de
fundo de reserva é despesa **extraordinária** (art. 22, X, "g"), do locador, e a
cláusula que a transfere é **nula** (art. 45). Provavelmente inócuo num prédio
sem condomínio — mas fica registrado.

---

## 3. RDP · ESTACIONAMENTO — a divergência maior

### 3.1 O que o contrato diz

`CONTRATO DE LOCAÇÃO DE IMÓVEL PARA ESTACIONAMENTO`, assinado em **13/02/2026**.

- **Locador: ESPÓLIO DE ANTONIO ALFARO LOZANO**, representado pela inventariante
  Vanda Lucia Goulart Alfaro Lozano
- Locatário: **ACADEMIA RIO DAS PEDRAS LTDA**, CNPJ 58.158.083/0001-21
- Imóvel: Av. Rio das Pedras, **262**, terreno **837 m²**,
  **Transcrição 73.237 de 08/08/1961**, 9º RI (transcrição, não matrícula)
- **Prazo: 120 (cento e vinte) meses — 15/02/2026 a 15/02/2036**
- **Aluguel escalonado:** 1º ao 3º mês **R$ 7.000** · 4º ao 12º **R$ 10.000** ·
  **13º ao término R$ 12.000**
- Vencimento dia **15**, primeiro aluguel **15/03/2026**
- **Reajuste: anual pelo IPCA, a partir do 25º mês**
- Fiança: Carlos Manuel + Zoraide (com outorga conjugal ✔)

### 3.2 Contra o cadastro

| Campo | Cadastro | Contrato | Diferença |
|---|---|---|---|
| Fim da vigência | **Fev/2031** | **15/02/2036** | **5 anos** |
| Faixa final | headline R$ 10.000 | **R$ 12.000 do 13º mês em diante** | R$ 2.000/mês |
| Total estimado | **R$ 420.000,00** | **R$ 1.407.000,00** nominal | **R$ 987.000** |
| Falta correr | "4a 6m" | **9 anos e 6 meses** | — |

**Conta do total real:** 3 × 7.000 + 9 × 10.000 + 108 × 12.000 =
21.000 + 90.000 + 1.296.000 = **R$ 1.407.000** (antes de qualquer IPCA).

**E há um defeito de cálculo na tela:** `420.000 = 7.000 × 60`. O "Total est."
de um cadastro escalonado está multiplicando **a primeira faixa** pelo prazo
inteiro, ignorando as faixas seguintes. Confere com o outro cadastro, que não é
escalonado: ACADEMIA mostra 2.280.000 = 38.000 × 60. **Vale conferir no código.**

### 3.3 O que este contrato tem de raro (e valioso)

- **Cláusula 13 — vedação à denúncia vazia**: o locador **renuncia expressamente**
  ao direito de denúncia vazia enquanto o locatário preencher os requisitos da
  renovatória. Proteção do ponto comercial acima do padrão de mercado.
- **Rescisão sem multa a partir do 60º mês**, com 30 dias de aviso. Isto é, na
  prática: **60 meses firmes + 60 opcionais**. Para IFRS 16, o prazo não
  cancelável é 60, não 120 — muda o passivo se um dia for capitalizar.
- **Benfeitorias NÃO são gratuitas**: são patrimônio do locatário até amortização,
  com indenização por **depreciação linear em 10 anos** se o locador retomar
  antes do 60º mês. É o inverso da renúncia usual da Súmula 335, e é bom para o
  grupo — mas exige guardar **notas fiscais das obras**, porque a indenização é
  "com base no custo comprovado por notas fiscais".
- **Cláusula de divergência de endereço**: a transcrição não bate com a
  numeração atual; a locadora assume a responsabilidade. O leitor precisa
  guardar **os dois endereços**.
- **Redução automática de 50% do aluguel** se o locador não regularizar o
  endereço em 30 dias da assinatura (§3º da cl. 10). Assinado em 13/02/2026 —
  **o prazo venceu em 15/03/2026**. Vale checar se foi cumprido: se não foi, há
  desconto contratual a exercer.
- **Mora uma pessoa no imóvel** (Sra. Izaltina Alves da Silva, 14.4), com multa
  diária de R$ 100 ao locador se não removê-la em 10 dias após notificação.
- **O espólio tinha 5 dias para apresentar o Termo de Inventariante homologado**,
  e os herdeiros deveriam assinar como anuentes **"sob pena de ineficácia do
  contrato perante terceiros"**. Não há prova disso nos arquivos.

---

## 4. Taipas — contrato + renovação + averbação

### 4.1 A cadeia de valores (quatro patamares, dois instrumentos)

Contrato de 2020: prazo 60 meses até **30/06/2025**, aluguel **R$ 10.000**,
vencimento dia 30.
- até **30/12/2020**: bonificado **na totalidade** — pagava só IPTU
- **30/01/2021 a 30/12/2021**: bonificação de **50%** → R$ 5.000
- a partir de 2022: R$ 10.000 + reajustes

Renovação de 2025: prorroga por 60 meses, **início 30/04/2025, término 30/04/2030**,
aluguel **R$ 15.000**, com bonificação de **R$ 2.979,51** até 30/12/2025 →
paga **R$ 12.020,49 + IPTU**; valor cheio a partir de **30/01/2026**.

`15.000,00 − 2.979,51 = 12.020,49` ✔ a conta fecha.

> **A renovação começa antes de o contrato anterior acabar.** O antigo terminava
> em **30/06/2025**; a renovação começa em **30/04/2025**. **Dois meses de
> sobreposição** — maio e junho de 2025 estão cobertos por dois instrumentos com
> valores diferentes (R$ 10.000 e R$ 12.020,49). O leitor tem que apontar; o
> jurídico decide.

### 4.2 Cláusula que a lei fulmina — e que está viva

Cláusula 4.1, nos **dois** instrumentos:

> "…reajuste ANUAL, com base na variação mensal acumulada do IGP-M … **Em caso de
> referido índice restar negativo no ano, será aplicado a porcentagem do reajuste
> do salário mínimo nacional vigente no corrente ano**."

O **art. 17 da Lei 8.245/91** veda expressamente a **vinculação do aluguel ao
salário mínimo**. E o gatilho não é hipotético: o IGP-M fechou **2025 em −1,05%**
e teve 12 meses acumulados negativos de **nov/2025 a mar/2026**. Ou seja, **a
cláusula nula é a que estaria valendo agora**. Vale conferir com o advogado o que
foi efetivamente aplicado no aniversário e se houve pagamento a maior.

### 4.3 A averbação — o que foi pedido e o que saiu

Requerimento manuscrito ao **18º Registro de Imóveis**, em **29/07/2021**,
pedindo averbação do contrato **"para garantia o direito de preferência da venda
do imóvel E garantia do prazo de vigência expresso no contrato"**.

O **Recibo de Títulos, prenotação nº 819.150, de 17/08/2021**, certifica os atos
praticados na matrícula **14.921**:

| Ato | Descrição |
|---|---|
| **AV.8** | Alteração de Número de Prédio |
| **AV.9** | **Locação — Cláusula de Preferência** |
| **AV.10** | Cláusula de Preferência (dois selos) |

Avaliação R$ 600.000,00 · emolumentos R$ 1.003,79.

> **Ponto a confirmar com o advogado.** Foram praticadas **averbações (AV)** de
> **preferência**. A proteção do **art. 8º** — o comprador do imóvel ter de
> respeitar o contrato até o fim — depende do **registro da cláusula de vigência**
> (Lei 6.015/73, art. 167, **I, item 3**), que é ato de **registro (R)**, não de
> averbação. **Nenhum ato "R." aparece neste recibo.** Se a leitura estiver certa,
> a Taipas tem **preferência na compra protegida e vigência não protegida** — e,
> se José Maria Nogueira vender, o comprador poderia denunciar com 90 dias.
> Conferir na certidão atualizada da matrícula.

### 4.4 A área não bate — em nenhum lugar

| Fonte | O que diz |
|---|---|
| **Contrato** (2020 e renovação) | "UM PRÉDIO com **4 pavimentos de 150 m² cada, somando 600 m²**", nº **30** conforme matrícula, nºs **11-15** conforme IPTU |
| **Matrícula 14.921** (abertura 1978) | **TERRENO** à Rua Seis, **289,00 m²** |
| **Matrícula**, ficha 02 (averbação de 1997) | recebeu o nº **30** da Rua João Correa Castro, **área construída 342,00 m²** |
| **Certidão de IPTU 2021** | R. João Correa Castro **11-15**, LT 43 Q 4 · terreno **331 m²** · **área construída 342 m²** · ano 1985 · uso coml./resid. |

**O contrato declara 600 m² construídos. A matrícula e a Prefeitura dizem 342 m².**
São **258 m² a mais no contrato** — na prática, indício forte de que **parte da
construção não está regularizada** (obra sem averbação e sem constar do cadastro
municipal). Para uma academia isso toca AVCB, alvará de funcionamento e seguro.
E o terreno tem três medidas diferentes: 289 m² (1978), 331 m² (IPTU 2021),
sem menção no contrato.

Ponto positivo: o **contribuinte do IPTU é ‹pessoa›**, CPF
‹CPF redigido› — **o mesmo locador** e o mesmo proprietário do R.07 da matrícula
(compra de 27/05/2019 por R$ 250.000,00). A cadeia dominial está limpa.

---

## 5. Estacionamento da X 4 (Av. Dep. Cantídio Sampaio, 4.900)

Contrato de **08/12/2023**, 5 anos até **07/12/2028**, locador Antonio Alves de
Souza (PF), locatária **ACADEMIA X 4 LTDA** (CNPJ 38.287.837/0001-36), galpão de
**400 m²**, finalidade **estacionamento de uma academia**.

Cinco achados, todos verificáveis no documento:

**1. O extenso não bate com o algarismo.** Cabeçalho: *"VALOR DO ALUGUEL:
R$ 5.000,00 (cinco mil reais)"*. Cláusula 3ª: *"…no importe de **R$ 5.000,00
(seis mil reais)**"*. Erro material clássico. Os R$ 5.000 são confirmados pelo
Parágrafo Quinto ("Retornando ao seu valor original de R$ 5.000,00").

**2. O corpo chama o contrato de sublocação.** O título e o cabeçalho dizem
LOCAÇÃO; o parágrafo de fecho do preâmbulo diz *"firmar o presente contrato de
**sublocação**"*. Se for sublocação de fato, o **art. 13** exige consentimento
prévio e escrito do locador original — que não está nos arquivos.

**3. Carência + desconto, com contrapartida de obra.** Parágrafo Quinto: isenção
dos **2 primeiros meses** (venc. 08/01 e 08/02/2024) e **desconto de R$ 1.500,00
→ R$ 3.500,00** durante os 12 primeiros meses, "**até o vencimento de 8 janeiro
de 2025**", retornando a R$ 5.000 "**em 8 de janeiro de 2025**". As duas metades
da frase se contradizem: 8/1/2025 é o último mês com desconto ou o primeiro sem?
**Ambíguo — o leitor marca, não escolhe.** Parágrafo Sexto condiciona o desconto a
o locatário fazer reforma geral; Parágrafo Sétimo manda **devolver isenção e
desconto** se o imóvel não voltar em ótimo estado (*clawback*).

**4. Reajuste sub-anual programado.** Parágrafo Terceiro: reajuste anual pelo
IPCA **"e … passará automaticamente a ser feito na menor periodicidade permitida
por legislação superveniente…, desde que tal periodicidade não seja inferior à
mensal"**. Hoje é inócua — a **Lei 10.192/2001, art. 2º, §1º** fulmina reajuste
com periodicidade inferior a um ano.

**5. Sem testemunhas.** Página 6: *"TESTEMUNHAS: 1º _____ 2º _____"* — as duas
linhas em branco, embora o texto diga "juntamente com as 02 (duas) testemunhas
abaixo". As firmas do locador e da locatária foram reconhecidas (40º Brasilândia
e 46º Vila Formosa), mas **sem duas testemunhas o contrato não é averbável nem
registrável** (STJ, REsp 475.033/SP). O mesmo defeito aparece no
**Estacionamento da RDP** (duas linhas em branco) e no **Aditivo da RDP**
(só uma testemunha assinou).

Detalhe operacional bom: a Cláusula 6ª manda **instalar relógios de água e luz
separados**, com 30 dias para transferir a titularidade — exatamente a
recomendação de medição individualizada.

---

## 6. MF63 (Av. Rio das Pedras, 1.793) — o caso que ensina o desmembramento

`1º TERMO ADITIVO AO CONTRATO DE LOCAÇÃO FIRMADO EM 27 DE DEZEMBRO DE 2021`,
assinado por **AludeSign** (terceiro provedor, além de DocuSign e Clicksign).
Locadora **MFL Participações e Empreendimentos S/C Ltda**, CNPJ 57.347.247/0001-04.

O aditivo faz duas coisas: troca o reajuste para **IPCA/IBGE** e **tira o IPTU de
dentro do aluguel**. O Parágrafo Primeiro é uma conta completa:

| | R$ |
|---|---|
| Aluguel atual (aluguel + IPTU juntos) | **11.260,28** |
| Aluguel desmembrado | 8.354,20 |
| Parcela de IPTU (exercício 2025) | 2.906,08 |
| Aluguel após reajuste IPCA | **8.726,80** |
| **Total devido em 25/01/2026** | **11.632,88** |

`8.354,20 + 2.906,08 = 11.260,28` ✔ · `8.726,80 + 2.906,08 = 11.632,88` ✔ ·
reajuste implícito **+4,46%**.

Os locatários passam a arcar com **50% do IPTU** (o tributo é rateado com outro
imóvel), em **12 parcelas** a partir de 25/01/2026, e o reajuste do IPTU passa a
incidir a partir de **25/02/2026**.

**Por que isto importa para o modelo do Finance:** um único valor no extrato
(R$ 11.632,88) é, contabilmente, **duas linhas de DRE** — Aluguel e IPTU — e cada
uma reajusta por regra diferente (IPCA contratual × lançamento da Prefeitura).
Um cadastro com um campo "valor mensal" não representa isso.

O log da AludeSign traz **5 signatários** (3 partes + 2 testemunhas) com CPF, IP,
**latitude e longitude**, hash SHA-256 e datas espalhadas de **22/01 a 30/01/2026**.
O corpo do aditivo **não tem data nenhuma** — a data real só existe no log.

---

## 7. Padrões do corpus que o leitor tem que tratar

| # | Padrão | Onde apareceu |
|---|---|---|
| 1 | **Zero camada de texto** | 10 de 10 |
| 2 | **Quem recebe não é o locador** | Estacionamento RDP (conta de Adriano Goulart Alfaro, PF) · X4 (conta da Rosane Simões Sociedade Individual de Advocacia) · MF63 (Bernardo Consultoria Imobiliária) · Taipas (Imobiliária Angelita Josino) |
| 3 | **Testemunhas ausentes ou incompletas** | X4 (nenhuma) · Estacionamento RDP (nenhuma) · Aditivo RDP (uma) |
| 4 | **Endereço/área divergindo do registro** | Estacionamento RDP (cláusula própria) · Taipas (600 × 342 m², nº 30 × 11-15) |
| 5 | **Aluguel com IPTU embutido** | X4 ("cumulado com o IPTU") · MF63 (até o aditivo desmembrar) |
| 6 | **Carência / bonificação** | **em 5 dos 5** contratos de locação lidos |
| 7 | **Dois índices no mesmo contrato** | X4 (reajuste IPCA, mora corrigida por IGP-M) · Taipas (IGP-M + salário mínimo) |
| 8 | **Texto riscado à mão em contrato assinado** | Taipas 2020 ("com início no dia 30/06/2020" riscado) |
| 9 | **Quadro Resumo** | RDP ACADEMIA (formal, e o aditivo altera "item 6.1 do Quadro Resumo") · X4 (bloco de cabeçalho) |
| 10 | **Três provedores de assinatura** | AludeSign (MF63) · reconhecimento de firma em papel (RDP, X4, Taipas) — nenhum DocuSign/Clicksign |

O item **8** é novo e não estava previsto: um extrator de texto leria o trecho
riscado como válido. Só leitura por imagem pega.

---

## 8. O que muda no desenho do leitor

1. **OCR/visão deixa de ser caso de exceção e vira o caminho principal.** O
   protótipo dizia "PDF nativo (sem OCR)" — trocar.
2. **`pagador ≠ locador` vira campo de primeira classe.** É o dado que faz a
   Conciliação casar: em 4 dos 5, o CNPJ/CPF do extrato não é o do locador.
3. **`aluguel_inclui_iptu` (booleano) + linha de IPTU separada.** Dois contratos
   embutem o tributo no aluguel.
4. **A ficha do imóvel guarda o endereço do contrato E o do registro E o do IPTU**,
   com a divergência marcada — nunca um só.
5. **Detectar rasura/riscado** e marcar a página como "alterada à mão".
6. **Validar contra a lei, não só contra o contrato:** vinculação a salário mínimo
   (art. 17), reajuste sub-anual (Lei 10.192), fundo de reserva no locatário
   (art. 22, X), ausência de duas testemunhas, caução em imóvel sem averbação.
7. **Sobreposição de vigências** entre contrato e renovação é um teste de
   consistência da cadeia, não um detalhe.
8. **Nunca casar contrato com cadastro pelo nome da rua.** Duas academias do
   grupo ficam na **Avenida Rio das Pedras**: a unidade **Rio das Pedras** no
   nº **341** e a unidade **Aricanduva** no nº **1.793**. Casar por logradouro
   põe o contrato de uma no cadastro da outra. O casamento é por **número +
   matrícula ou inscrição municipal** — e, na dúvida, o leitor pergunta em vez
   de adivinhar.

---

## 9. Pendências para o Gustavo

**Financeiro — conferir e corrigir no Finance**
- [ ] ACADEMIA: início Nov/2024 (não Out), fim **11/11/2029** (não Set/2029)
- [ ] ACADEMIA: lançar a **carência de 5 meses** e o **escalonamento do aditivo**
- [ ] ESTACIONAMENTO: prazo até **15/02/2036** (não Fev/2031)
- [ ] ESTACIONAMENTO: faixa de **R$ 12.000 a partir do 13º mês** (mar/2027)
- [ ] Verificar o cálculo de **"Total est."** em cadastro escalonado (parece usar só a 1ª faixa)
- [ ] Existe linha de **IPTU** para Av. Rio das Pedras 341? A primeira parcela venceu 22/02/2025
- [ ] Taipas e X4 estão cadastradas? Com as bonificações?
- [ ] **Aricanduva não tem cadastro nenhum** — `extras` com `unit_id='ari'` devolve zero linhas, e a linha Aluguel do DRE vem inteira dos cadastros. O aluguel da ARI (MF63/MFL, Av. Rio das Pedras 1.793) **não está no DRE**

**Jurídico — levar ao advogado**
- [ ] Taipas: a **cláusula de vigência** foi registrada, ou só averbada a preferência?
- [ ] Taipas: cláusula do **salário mínimo** — o que foi aplicado no aniversário?
- [ ] Taipas: **600 m² × 342 m²** — regularização da construção
- [ ] Taipas: **sobreposição** de maio e junho de 2025 entre contrato e renovação
- [ ] RDP: **caução em imóvel** (matrícula 204.507) foi averbada?
- [ ] RDP: divergência de um mês na carência entre contrato e aditivo
- [ ] RDP: reajuste de **nov/2025 com IGP-M negativo** — o que foi feito? E nov/2026?
- [ ] Estacionamento RDP: **Termo de Inventariante** e anuência dos herdeiros
- [ ] Estacionamento RDP: o endereço foi regularizado em 30 dias? Se não, cabe **50% de desconto**
- [ ] X4: é locação ou **sublocação**? Há anuência do locador original?
- [ ] X4 e Estacionamento RDP: contratos **sem testemunhas** — aditivo para sanar?

**Falta ler**
- [ ] `MF63 Contrato escaneado.pdf` (19 pg) e `contrato escaneado.pdf` (13 pg)

---

## 10. Janelas de renovatória, calculadas

Fórmula: abre em `fim − 12 meses`, **fecha em `fim − 6 meses`** (decadencial).

| Contrato | Fim | Abre | **Fecha** |
|---|---|---|---|
| Estacionamento X4 | 07/12/2028 | 07/12/2027 | **07/06/2028** |
| ACADEMIA RDP | 11/11/2029 | 11/11/2028 | **11/05/2029** |
| Taipas (renovação) | 30/04/2030 | 30/04/2029 | **30/10/2029** |
| Estacionamento RDP | 15/02/2036 | 15/02/2035 | **15/08/2035** |

Nenhuma está aberta hoje. A primeira abre em **dez/2027**.

