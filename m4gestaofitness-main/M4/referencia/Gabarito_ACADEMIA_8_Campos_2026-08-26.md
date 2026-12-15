---
tipo: referencia
area: legal
---

# Gabarito da ACADEMIA — os 8 campos, lidos à mão do texto do OCR

**26/08/2026.** Este é o **padrão de aferição** da fatia 3: os oito campos do Finance
lidos à mão do texto que o worker extraiu, com a citação de onde cada um saiu. É
contra esta tabela que se mede "quanto o leitor acerta".

Foi feito depois da leitura real (23 páginas, 41.108 caracteres), então usa
exatamente o mesmo insumo que o modelo vai receber — não o PDF original.

---

## 1. Os oito campos

| # | Campo | Valor no contrato | Origem |
|---|---|---|---|
| 1 | **Aluguel mensal** | R$ 38.000,00 | Contrato, p. 2, item 5 |
| 2 | **Início da vigência** | 11/11/2024 | Contrato, p. 2, item 4 |
| 3 | **Prazo** | 60 meses (fim 11/11/2029) | Contrato, p. 2, item 4 |
| 4 | **Índice de reajuste** | IGP-M/FGV | Contrato, p. 3, item 7 |
| 5 | **Periodicidade / mês do reajuste** | Anual · aniversário em **novembro** | Contrato, p. 3, item 7 + início em 11/11 |
| 6 | **Dia de vencimento** | **12** | Contrato, p. 2, item 6 |
| 7 | **Locador (quem recebe)** | APIÁ INVESTIMENTOS E ADMINISTRAÇÕES LTDA · CNPJ 07.124.783/0001-64 | Contrato, p. 1, item 1 |
| 8 | **Imóvel** | Av. Rio das Pedras, **341** · matrícula **209.852** (9º CRI) · contribuinte 116.278.0069-6 | Contrato, p. 2, item 3 |

Trechos literais, como a citação terá de devolver:

> **4. PRAZO DO CONTRATO:** Será de 60 (sessenta) meses, com início no dia
> 11/11/2024, encerrando-se no dia 11/11/2029.
>
> **5. VALOR DO ALUGUEL MENSAL:** R$ 38.000,00 (trinta e oito mil reais).
>
> **6. VENCIMENTO E FORMA DE PAGAMENTO:** Todo dia 12 (doze) de cada mês
> subsequente ao vencido, por meio de boleto bancário […]
>
> **7. REAJUSTE:** Anual, pelo índice acumulado do IGPM/FGV dos últimos 12 (doze)
> meses, imediatamente anteriores ao mês de reajuste.

## 2. A carência — que é o campo que o cadastro não tem

O contrato e o aditivo, juntos, definem um **escalonamento**, não um valor único:

| Período | Valor devido | Origem |
|---|---|---|
| nov/2024 → abr/2025 | **R$ 0** (carência) | Contrato p. 2, item 6.1 |
| 11/05/2025 | **R$ 12.000,00** | Aditivo p. 2, novo item 6.1 |
| 11/06/2025 | **R$ 30.000,00** | Aditivo p. 2 |
| 11/07/2025 | **R$ 34.000,00** | Aditivo p. 2 |
| a partir de 11/08/2025 | **R$ 38.000,00** | Aditivo p. 2 |

> *"em 11/05/2025 o LOCATÁRIO pagará à LOCADORA aluguel mensal no montante de
> R$ 12.000,00 […] em 11/06/2025 […] R$ 30.000,00 […] em 11/07/2025 […]
> R$ 34.000,00. A partir do vencimento 11/08/2025 […] o valor integral […]
> R$ 38.000,00 e suas devidas correções."*

**O valor vigente só existe cruzando os dois documentos.** É a prova, no acervo
real, de que aditivo é *event log* e não *snapshot*.

## 3. Três armadilhas que este contrato contém — e que o leitor vai enfrentar

### 3.1 O documento se contradiz sobre o dia do vencimento

O item 6 diz **"Todo dia 12"**. Mas o item 6.1 e o aditivo inteiro falam em
vencimentos no **dia 11** (11/05/2025, 11/06/2025, 11/07/2025, 11/08/2025).

Um leitor que devolva "11" não está inventando: está citando. Um que devolva "12"
também. **Nenhum código resolve isso** — é decisão de quem conhece o pagamento
real. É exatamente o caso que a regra "sem citação, não grava" existe para expor.

### 3.2 O aditivo cita errado a data que ele próprio altera

O contrato (item 6.1) diz que a carência vai de 11/11/2024 a **11/05/2025**.
O aditivo, ao recapitular, diz que ia de 11/11/2024 a **11/04/2025**.

Um mês de diferença, dentro do mesmo acervo, em documento assinado. Vale
**R$ 38.000**.

### 3.3 "5 meses" que abrangem seis

*"período de carência de 5 (cinco) meses […] com início em 11/11/2024 e término em
11/05/2025"* — nov, dez, jan, fev, mar, abr, mai são sete vencimentos; o intervalo
nomeado tem seis meses; o número por extenso diz cinco. É o mesmo padrão da
divergência algarismo × extenso que a auditoria já tinha catalogado (X4:
*"R$ 5.000,00 (seis mil reais)"*).

## 4. O que o cadastro do Finance diz hoje

| | Cadastro | Contrato |
|---|---|---|
| Valor | R$ 38.000,00 | R$ 38.000,00 ✔ |
| Início | **Out/2024** | **11/11/2024** ✘ |
| Fim | **Set/2029** | **11/11/2029** ✘ |
| Prazo | 60 meses | 60 meses ✔ |
| Carência | **não existe** | 6 meses + escalonamento ✘ |
| Reajuste / vencimento | campos criados em 25/08, ainda **vazios** | IGP-M · dia 12 (ou 11) ✘ |

**A janela inteira está deslocada** — um mês no começo, dois no fim — e o
escalonamento não existe no cadastro. O `Total est. R$ 2.280.000,00` acerta a
contagem de meses (60 × 38.000) e erra quais meses são, e erra que os cinco
primeiros valiam zero.

**A conta do impacto no DRE não entra aqui de propósito.** Ela depende de resolver
o 5-ou-6 do §3.3 e o 11-ou-12 do §3.1 — e, pela regra 3, quem calcula é código
determinístico depois que uma pessoa fechar as duas dúvidas. O leitor lê; ele não
decide.

## 5. Por que este documento é o gabarito

Ele tem as três propriedades que a aferição exige:

1. **Sai do mesmo texto** que o modelo vai receber — texto de OCR, não o PDF.
2. **Cada valor tem citação** — documento, página e trecho literal.
3. **Contém os casos difíceis**, não só os fáceis: dois documentos que se
   contradizem, um número por extenso que não bate, e um campo (carência) que não
   existe em nenhum dos dois isoladamente.

Um leitor que acerte 8 de 8 aqui não está bom por sorte.

