---
tipo: referencia
area: legal
---

# A terceira forma de degrau, e o primeiro erro de dinheiro que o leitor achou sozinho

**31/08/2026.** O dia em que o M4 Legal leu um contrato, comparou com o cadastro,
achou um erro de R$ 12.000 que ninguém tinha visto, mostrou o trecho que o
sustenta e propôs o conserto.

---

## O resultado

O `ESTACIONAMENTO` de Rio das Pedras punha o aluguel cheio de **R$ 12.000 a partir
de Set/2026**. O contrato manda a partir do **13º mês**, que é **Mar/2027**. Seis
meses a R$ 2.000 a mais.

| | antes | depois |
|---|---|---|
| degraus | Mar/2026 7.000 · Jun/2026 10.000 · **Set/2026** 12.000 | Mar/2026 7.000 · Jun/2026 10.000 · **Mar/2027** 12.000 |
| Total est. | R$ 1.419.000 | **R$ 1.407.000** |
| selo | *Degraus não lidos* | **Conciliado com o contrato · 3 de 3 conferem** |

Correção registrada em `legal_correcoes` como `escalonamento @31/08 16:20`, com
desfazer no histórico da ficha.

---

## A peça que faltava

`legal_faixas` sabia guardar duas formas de degrau: uma **data de pagamento**
(`vencimento`) ou um **mês de uso** (`referencia_ano` + `referencia_mes`). O
contrato do Estacionamento usa uma terceira, que é comum e não existia:

> *Do 1º ao 3º mês: R$ 7.000,00 · Do 4º ao 12º mês: R$ 10.000,00 ·
> A partir do 13º mês até o término: R$ 12.000,00*

**A posição na série.** Foi acrescentada como `legal_faixas.mes_ordinal int`,
1-based, contada do início da vigência, com a `forma_ck` passando a exigir
exatamente uma das **três**.

### A conversão, e por que ela não leva o regime

```
vencimento  →  o mês da data, SEM deslocamento
referencia  →  o mês + deslocamentoDoRegime(regime)
ordinal N   →  inicio + (N − 1), SEM deslocamento
```

A vigência do cadastro **já marca os meses do PAGAMENTO** (decisão de 22/08,
reafirmada em 26/08). Então o 1º mês da locação é, por definição, pago no
primeiro mês da vigência. O deslocamento do regime já está embutido em `inicio`;
aplicá-lo de novo desloca duas vezes.

Conferido contra o dado real duas vezes: ordinal 4 → Jun/2026, que é onde o
degrau de R$ 10.000 já estava certo no cadastro; ordinal 13 → Mar/2027, que é
onde o de R$ 12.000 deveria estar e não estava.

### Só o começo do intervalo é gravado

`effectiveMonthlyValue` segura o valor até o degrau seguinte, então três
intervalos viram três degraus, não trinta e seis. Isso **inverte** a regra das
outras duas formas, onde uma faixa é um valor para um mês — e está escrito assim
na instrução do leitor.

---

## A trava que salvou o dia

O OCR leu `Do1ºao 3º mês` como **`Do7ºao 3º mês`**. Um dígito.

O leitor mandou os três degraus, e o `leitor-extrai.js` recusou a remessa
inteira:

> `faixa 2: a posição 4º não vem depois de 7º — os degraus por posição têm de crescer; provável dígito trocado na leitura`

**Posições têm de crescer.** Fora de ordem, recusa tudo e escreve o motivo no
`faixas_aviso`. Dígito trocado virou aviso honesto em vez de DRE errado em
silêncio. Testado: `[7,4,13]` recusa, `[1,4,13]` passa, `[4,4]` recusa, e faixa
de outra forma no meio não atrapalha.

---

## O OCR: medido, não chutado

Primeira hipótese: ruído. **Errada.** Meu teste inicial usava PNG colorido com
`psm` automático; o worker usa `-gray -jpeg --psm 6`. Rodando o pipeline exato,
o erro é **determinístico**:

| | 2.400 | 3.200 | 4.000 |
|---|---|---|---|
| jpeg + gray + psm6 (o worker) | **Do7º** ✗ | Do1º ✓ | Do1º ✓ |
| png + gray + psm6 | Do7º ✗ | Do1º ✓ | Do1º ✓ |
| png + gray + psm3 | Do7º ✗ | Do1º ✓ | Do1º ✓ |

JPEG não tem culpa, `psm` não tem culpa. É a altura.

**Custo do salto, medido:** pico do tesseract de 79 MB para 110 MB (a máquina tem
1.024) e +0,6 s por página. O medo de OOM no comentário da `[[vm]]` era de um
render de 33 megapixels; a 3.200 são 7.

`OCR_ALTURA_PX` foi de **2.400 para 3.200** no `fly.leitor.toml`, com os números
no comentário.

---

## O caminho, ponta a ponta

1. Coluna `mes_ordinal`, `forma_ck` de três vias e `legal_worker_faixas`
   aceitando a forma nova — **direto no banco**.
2. `leitor-extrai.js`: parser `ordinalBR`, a forma no esquema, a instrução
   invertida para intervalos, o ramo do mapeamento e a trava da ordem crescente.
3. Prompt 29 no Lovable: a conversão, a trava da âncora e duas correções que
   vieram de carona e eram necessárias (o aluguel cala quando a escada cobre o
   início; a base não vira zero).
4. `fly deploy` — e a extração recusou, com a trava funcionando.
5. **Fui ao PDF e li a página 2 com meus olhos.** É `1º`.
6. Medi o OCR nas três alturas com o pipeline exato. 3.200 e deploy.
7. Releitura → os três degraus, com citação da página 2, confiança alta.
8. Prompt 30: o caminho de **escrita** também precisava enxergar a coluna.
9. Conferência dos 8 campos e dos 3 degraus, e a correção aplicada.

---

## O que ficou aberto

**A trava da âncora não existe no caminho de escrita.** O `veredito.ts` força
`incompleto` quando há faixa ordinal e o `inicio_vigencia` não confere. O
`aplicarCorrecao` exige que o campo esteja *conferido*, mas **nunca compara** o
valor dele com o início do cadastro. Até 31/08 isso era inerte, porque faixa
ordinal sempre estourava antes de escrever. **Agora ela escreve** — e um cadastro
cujo início discorde pode receber degraus deslocados em silêncio. A tela parece
fechar o caminho (`acaoDoEscalonamento` troca o botão por aviso quando o veredito
é `incompleto`), mas é **uma** guarda, e o servidor — onde todas as outras travas
moram — não checa.

**Nenhum teste cobre o caminho de escrita com faixa ordinal.** Os 13 testes
ordinais exercitam leitura.

**A coluna não está em migration nenhuma** — eu a criei direto no banco. Quem
reconstruir do zero vai ter o `select` quebrando.

**`CorrecaoAplicada.alvo`** está tipado `"aluguel" | "vigencia"` em
`contratos.functions.ts`; correção de escalonamento aparece no histórico sob um
tipo que não a admite.

---

## A carência da ACADEMIA — R$ 190.000

A próxima, e a que vale mais. **Duas das três peças que ela precisava foram
feitas hoje**, de carona no prompt 29: o `monthly_value` parou de virar zero, e a
comparação do aluguel cala quando há degrau no mês de início.

Falta uma, e eu a descrevi errado antes: **não** é a forma ordinal. O contrato da
ACADEMIA dá a carência **por datas** — *"5 (cinco) meses, com início em
11/11/2024 e término em 11/05/2025"*. O que falta é **permitir faixa com valor
zero quando a cláusula é de carência**.

A proibição atual existe por um bom motivo: foi ela que impediu "5 (cinco) meses"
de virar R$ 5,00. A exceção tem de ser estreita — a palavra *carência* ou
*isenção* é o que autoriza o zero, e a observação registra que o zero veio da
palavra, não de um número impresso.

Custo: uma mudança no `leitor-extrai.js`, um deploy, e uma releitura da ACADEMIA
— que apaga as conferências dela, como apagou as do Estacionamento hoje.

