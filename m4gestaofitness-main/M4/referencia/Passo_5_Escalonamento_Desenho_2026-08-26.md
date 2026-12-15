---
tipo: referencia
area: legal
---

# Passo 5 — o escalonamento: desenho da metade "extrair"

26/08/2026. Documento para ler e aprovar **antes** de qualquer código.

---

## 1. O problema, em números

O leitor lê o aluguel do ACADEMIA e devolve **R$ 38.000,00**, com citação, confiança alta. O
cadastro do Finance diz **R$ 38.000,00**. A tela compara e escreve, em verde: **confere**.

E está errado. Em maio, junho e julho de 2025 o aditivo mandava pagar **R$ 12.000**,
**R$ 30.000** e **R$ 34.000**. Foram lançados R$ 38.000 nos três. **R$ 38.000 a mais no DRE** —
exatamente um mês de aluguel, diluído em três.

O leitor **viu** isso. Está escrito na nota dele, em texto corrido:

> *"O Aditivo (doc 0, pág. 2) nao alterou o item 5, mas alterou temporariamente os valores a
> vencer em maio a julho/2025 via item 6.1 (carencia parcial e gradativa: R$ 12.000,00 em
> 11/05/2025; R$ 30.000,00 em 11/06/2025; R$ 34.000,00 em 11/07/2025), retornando ao valor
> integral a partir de 11/08/2025."*

Ele leu certo e não teve onde guardar. **Um campo é um número; carência é calendário.**

E isto não é caso isolado. O acervo já tem, com resposta conhecida:

| contrato | faixas |
|---|---|
| ACADEMIA + aditivo | 4 (12k · 30k · 34k · volta a 38k) |
| Estacionamento RDP | 3 faixas + reajuste no 25º mês |
| Taipas + renovação | 4 patamares de valor |

Três dos dez contratos do acervo. Não é exceção — é a forma normal de um contrato de locação.

---

## 2. O que o documento diz, e por que não se normaliza na leitura

O aditivo do ACADEMIA fala em **datas de vencimento**: *"a vencer em 11/05/2025"*. Outros
contratos falam em **mês de referência**: *"o aluguel de maio/2025 será de R$ 12.000"*. E o
Estacionamento fala em **posição na série**: *"a partir do 25º mês"*.

São três formas de dizer coisas diferentes, e a tentação é converter tudo para mês na hora de
ler. **Não se converte.** O leitor grava o que o papel escreveu, e a conversão acontece depois,
onde ela pode ser revista.

O motivo é concreto: converter uma data de vencimento em mês de competência depende de uma
regra contábil — se a despesa é do mês do pagamento ou do mês de uso — que **ainda não está
decidida** e que vale para o sistema inteiro, não para este contrato. Se o leitor converter na
leitura, a decisão fica congelada dentro de cada linha lida, e mudá-la depois exige reler todos
os contratos.

> **Regra: a extração guarda a forma original. A conversão é código determinístico, na
> comparação.** É a mesma disciplina da regra 3 do módulo, aplicada a uma dimensão nova.

---

## 3. Onde a lista mora — `legal_faixas`

`legal_campos` tem uma constraint que limita `campo` a oito nomes, cada um com um valor. Uma
lista de tamanho variável não cabe ali, e **não deve caber por remendo**: cada faixa precisa da
sua própria citação, e a regra "sem citação, não grava" não afrouxa porque o dado ficou mais
complicado.

Tabela nova, espelhando `legal_campos`:

```
legal_faixas
  id · contrato_id → legal_contratos (on delete cascade)
  ordem              int     -- 1..n, a ordem em que aparecem no documento
  campo              text    -- por ora só 'aluguel_mensal'; outros valores podem escalonar

  -- o que o documento diz, na forma em que ele diz (exatamente um dos dois)
  vencimento         date    -- "a vencer em 11/05/2025"
  referencia_ano     int
  referencia_mes     int     -- "o aluguel de maio/2025"  (0-indexed, como todo o Finance)

  valor              numeric(14,2)   NOT NULL

  -- a citação, mesma regra do resto do módulo
  documento_id → legal_documentos · pagina int · trecho text NOT NULL
  confianca text · observacao text · modelo text · extraido_em timestamptz
  conferido_em timestamptz · conferido_por uuid · valor_confirmado numeric(14,2)
```

Com as constraints que fazem a regra valer no banco, não na tela:

```
legal_faixas_forma_ck    -- exatamente uma das duas formas está preenchida:
                         --   (vencimento not null and referencia_ano is null)
                         --   ou (vencimento is null and referencia_ano/mes not null)
legal_faixas_trecho_ck   -- length(btrim(trecho)) >= 12
legal_faixas_mes_ck      -- referencia_mes entre 0 e 11
legal_faixas_conf_ck     -- confianca in ('alta','media','baixa')
unique (contrato_id, ordem)
```

**Por que uma tabela e não um `jsonb` dentro de `legal_campos`:** porque a verificação de
citação que já existe — o banco confere que o trecho aparece de verdade na página citada — é
por linha. Num blob, ela vira uma função sobre array e a mensagem de erro deixa de dizer *qual*
degrau tem o problema. E porque conferir faixa a faixa na tela precisa de um `conferido_em` por
faixa.

**O valor base não sai de `legal_campos`.** `aluguel_mensal` continua sendo R$ 38.000 — as
faixas são **exceções a ele**, não substituição. É assim que o `meta.steps` do Finance também
funciona, e é o que permite dizer "o aluguel é 38 mil, com carência em três meses" em vez de
"o aluguel são quatro números".

---

## 4. A citação, degrau por degrau

Cada faixa carrega seu próprio `trecho`, e o banco verifica que ele existe na página citada —
a mesma função de guarda que `legal_worker_campo` já usa hoje:

```
alvo := regexp_replace(lower(trecho), '[^[:alnum:]]', '', 'g');
-- procura alvo dentro do texto normalizado da página citada
-- não achou → exceção, a faixa não entra
```

No ACADEMIA, as quatro faixas saem da **mesma cláusula** do aditivo. Então os quatro trechos
serão iguais ou muito próximos — o que é normal e não é problema: uma cláusula pode sustentar
vários degraus, do mesmo jeito que a cláusula do prazo sustenta início e prazo.

Uma faixa **sem** trecho válido não é registrada, e a cadeia não falha por isso: fica anotado
que a leitura viu um escalonamento e não conseguiu ancorá-lo. É o mesmo tratamento que um campo
`nao_encontrado` recebe hoje.

---

## 5. O que muda no worker

**`leitor-extrai.js`** — a ferramenta `registrar_ficha` ganha um segundo array. Hoje:

```js
input_schema: { properties: { campos: { type: "array", items: { … 8 nomes fixos … } } } }
```

Passa a:

```js
input_schema: {
  properties: {
    campos: { … como hoje, sem mudança … },
    faixas: {
      type: "array",
      items: {
        additionalProperties: false,
        required: ["ordem","campo","forma","valor","documento","pagina","trecho","confianca","observacao"],
        properties: {
          ordem: { type: "integer" },
          campo: { type: "string", enum: ["aluguel_mensal"] },
          forma: { type: "string", enum: ["vencimento","referencia"] },
          vencimento: { type: ["string","null"] },      // AAAA-MM-DD
          referencia_ano: { type: ["integer","null"] },
          referencia_mes: { type: ["integer","null"] }, // 0-indexed
          valor: { type: "number" },
          documento: { type: "integer" }, pagina: { type: "integer" },
          trecho: { type: "string" }, confianca: { type: "string", enum: ["alta","media","baixa"] },
          observacao: { type: "string" },
        },
      },
    },
  },
}
```

`faixas` vazio é o caso comum — a maioria dos contratos não escalona.

**A instrução ao leitor** ganha um parágrafo, e ele precisa ser específico ou o modelo inventa:

> Se o contrato ou um aditivo estabelecer, para **meses específicos**, um valor de aluguel
> diferente do valor mensal — carência, carência gradativa, escalonamento, desconto temporário,
> degrau por tempo de contrato — registre **uma faixa por valor**, na ordem em que aparecem, com
> o trecho que sustenta cada uma. Grave a data ou o mês **exatamente como o documento escreveu**:
> se ele diz "a vencer em 11/05/2025", a forma é `vencimento`; se diz "o aluguel de maio/2025",
> a forma é `referencia`. Não converta uma na outra. Não registre faixa para reajuste anual por
> índice — isso é outro campo.

**Nova função no banco**, `legal_worker_faixa(...)`, espelhando `legal_worker_campo`:
`security definer`, revogada de `public/anon/authenticated`, concedida só ao `worker_banco`,
com a verificação de citação dentro.

**E `legal_worker_extrair_pegar` precisa limpar as faixas da cadeia** junto com os campos, ao
começar uma reextração. Senão a segunda leitura acumula em cima da primeira. É uma linha, e é o
tipo de coisa que só aparece na terceira vez que alguém reenvia um contrato.

---

## 6. Como saberemos se funciona

**O gabarito já existe.** Três contratos do acervo têm escalonamento com resposta conhecida,
lida à mão em 25/08 (`Contratos_Auditoria_do_Corpus_Real_2026-08-25.md`):

| contrato | o que o leitor tem de achar |
|---|---|
| ACADEMIA + aditivo | 12.000 · 30.000 · 34.000 · volta a 38.000, com as datas 11/05, 11/06, 11/07 e 11/08 de 2025 |
| Estacionamento RDP | 3 faixas, mais o reajuste do 25º mês (que **não** é faixa) |
| Taipas + renovação | 4 patamares, com sobreposição de vigência entre contrato e renovação |

O Estacionamento é o teste mais duro: ele tem faixa **e** reajuste por índice na mesma cláusula,
e o leitor precisa distinguir. Se ele registrar o reajuste como faixa, erra.

O Taipas é o segundo mais duro: o valor muda por **renovação**, não por aditivo, e há
sobreposição de vigência — o que é passo 5 na sua outra metade (cadeia de aditivos) e pode não
sair nesta fatia.

**Medida de aceite:** ACADEMIA com as quatro faixas certas e citadas; Estacionamento com três
faixas e **sem** confundir o reajuste; nenhuma faixa inventada em contrato que não tem.

---

## 7. O que fica de fora desta fatia

**A comparação com `meta.steps`.** O cadastro do Finance já sabe guardar escalonamento —
`meta.steps = [{ano, mês, valor}]`, 0-indexed, e o ESTACIONAMENTO já usa com três faixas. Mas
comparar exige converter a forma do documento em mês de competência, e isso depende da decisão
que está com você e com o financeiro. **A gaveta existe e está vazia no ACADEMIA.**

**A correção do cadastro a partir das faixas.** Vem depois da comparação, e usa a mesma
máquina de `legal_correcoes` que já está pronta — com um `alvo` novo, `escalonamento`.

**A tela.** As faixas na ficha de conferência são uma fatia própria, depois de a extração
funcionar. Não adianta desenhar tela para dado que ainda não existe.

---

## 8. O que você vai ter de fazer

Diferente das últimas seis builds: **isto não é um prompt no Lovable.**

| passo | onde |
|---|---|
| criar a tabela e a função | minhas mãos, direto no banco |
| alterar `leitor-extrai.js` e a instrução do leitor | arquivos na sua pasta, eu edito |
| conferir a sintaxe | `node --check leitor-extrai.js` |
| subir | `fly deploy -c fly.leitor.toml -a m4-worker-leitor`, no seu Terminal |
| reler o ACADEMIA | botão "Reenviar para leitura" na tela |
| conferir o resultado | eu, no banco, faixa por faixa contra o gabarito |

O deploy leva uns três minutos e reinicia o worker. A releitura do ACADEMIA custa uma chamada
ao modelo — **US$ 0,177**, medido.

**Risco do deploy:** se o `leitor-extrai.js` novo tiver erro, o worker sobe e falha ao extrair,
mas o OCR e o resto continuam. Nada se perde: a cadeia fica em `erro` e é reprocessável. O
caminho de volta é `fly deploy` da imagem anterior.

---

## 9. A pergunta que fica para você

Antes de eu escrever código: **este desenho guarda a informação certa?**

O ponto onde eu mais posso estar errado é o §2 — guardar a forma original em vez de converter
na leitura. Ele custa uma coluna a mais e uma constraint, e paga quando a regra contábil mudar
ou quando aparecer um contrato que escalona por posição ("a partir do 25º mês") em vez de por
data. Se você achar que é complicação desnecessária, é agora que se corta.

