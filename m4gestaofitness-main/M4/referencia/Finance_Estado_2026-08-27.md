---
tipo: referencia
area: finance
---

# Estado em 27/08/2026 — o dia em que o leitor fechou o ciclo e leu o segundo contrato

Documento de retomada. Se a conversa foi compactada ou é uma sessão nova, comece por aqui.

## O que aconteceu, em duas linhas

O leitor passou a **ler o escalonamento, comparar com o cadastro e corrigi-lo** — a primeira
correção real tirou **R$ 38.000** de despesa que o DRE cobrava e nunca saiu da conta. Depois leu o
**segundo contrato do acervo** (Estacionamento RDP) e achou **cinco anos de vigência** que o
cadastro não tinha.

## Quatro builds e dois deploys

| # | o que fez | estado |
|---|---|---|
| 20 | regime de pagamento (quando o contrato paga) | publicado |
| — | passo 5 "extrair": `legal_faixas` + worker lendo degraus | 2 × `fly deploy` |
| 21 | `meta` que não se apaga (`mesclarMeta` no servidor) | publicado |
| 22 | escalonamento: ver e comparar | publicado |
| 23 | escalonamento: corrigir | publicado |

## ACADEMIA — fechado

```
8 de 8 conferidos · 4 de 4 conferem
regime 'mes_seguinte' · vigência Dez/2024 → Nov/2029 · monthly_value R$ 38.000
meta.steps  Dez/2024 38k (âncora) · Mai 12k · Jun 30k · Jul 34k · Ago 38k
```
DRE conferido em produção: Abr/2025 R$ 38.000 · Mai R$ 12.000 · Jun R$ 30.000 · Jul R$ 34.000.

## ESTACIONAMENTO RDP — o segundo contrato, lido em 27/08

**Oito de oito campos certos**, incluindo o teste mais duro do acervo: o **IPCA a partir do 25º
mês** saiu em `indice_reajuste` e **não virou faixa**. O leitor ainda diagnosticou três defeitos
de OCR sozinho (`"85º"` = `"§ 5º"`, `"nie"` = `"nº"`, `"Do7ºao 3º mês"` = `"Do 1º ao 3º"`).

**Zero faixas, e o motivo ficou gravado:**
`faixas_aviso: faixa 1: não consegui ler o mês "Do7ºao 3º mês"`.
O contrato dá os degraus por **posição na série** — *"do 1º ao 3º mês"* —, forma que
`legal_faixas` não tem. O desenho de 26/08 §2 previu isso citando *"a partir do 25º mês"*, e a
tabela saiu só com `vencimento` e `referencia`. **Buraco meu.** A máquina se comportou como
desenhada: recusou tudo em vez de gravar meia lista, e deixou o porquê à vista.

**Corrigido nesta sessão:** regime respondido (`mes_seguinte`), 8 campos conferidos, e a
**vigência de Fev/2031 para Fev/2036** — 60 meses a mais, ~R$ 720.000 de despesa futura que a
projeção não conhecia.

### Este contrato não tem aluguel base — e isso muda o modelo

A cláusula 3ª dá **só** a escada: 1º-3º mês R$ 7.000 · 4º-12º R$ 10.000 · 13º ao término
R$ 12.000. Não existe linha dizendo "o aluguel mensal é X". **A escada é o aluguel.**

O ACADEMIA é o contrário: base impressa (R$ 38.000) com exceções temporárias por aditivo.

Consequências:

- `aluguel_mensal = 12.000` é **escolha do leitor** (pegou o último degrau), e o cadastro tem
  R$ 7.000 (o Finance grava a primeira faixa). Os dois são arbitrários e a comparação entre eles
  **não quer dizer nada** neste contrato. Conserto certo: a comparação de aluguel **se cala**
  quando os degraus cobrem a vigência desde o início.
- A **âncora sobrevive pelo motivo certo**: a regra "não cria âncora quando um degrau já cai no
  mês de início" cobre exatamente este caso. Sem ela, o sistema poria R$ 12.000 em Mar/2026, que
  deve ser R$ 7.000.

### Erro de R$ 12.000 confirmado contra o texto

Primeiro pagamento 15/03/2026. Logo: Mar-Mai/2026 R$ 7.000 · **Jun/2026-Fev/2027 R$ 10.000** ·
Mar/2027 em diante R$ 12.000. O cadastro sobe para R$ 12.000 em **Set/2026**, seis meses cedo —
**R$ 2.000 a mais por mês, seis meses**. Não dá para corrigir enquanto as faixas não entrarem.

### Duas coisas do contrato que ninguém tinha visto

**60 ou 120 meses — decisão aberta, e é do Gustavo.** A cláusula 2ª dá rescisão **sem multa a
partir do 60º mês**. Mar/2026 + 60 = **Fev/2031**, exatamente onde o cadastro terminava. Pode não
ter sido erro: pode ter sido alguém lançando o prazo **não cancelável** (que é a leitura de
IFRS 16) em vez do prazo contratual. A correção para Fev/2036 foi aplicada em 27/08 e **está
desfazível pelo histórico da ficha**.

**O aluguel não é pago ao locador.** O §1º da cláusula 3ª manda pagar em conta de **ADRIANO
‹pessoa›**, CPF ‹CPF redigido›, ‹dados bancários redigidos›, com autorização
irrevogável da locadora. No extrato o nome **não** será ESPÓLIO DE ANTONIO ALFARO LOZANO. Isso
importa para o casamento automático extrato × contrato.

## As três decisões de hoje que valem para sempre

**1. A âncora.** Os degraus têm de **bastar-se**: quando o escalonamento começa no meio da
vigência, o primeiro degrau é o valor cheio no mês de início. Sem isso o DRE depende de
`monthly_value`, e o formulário de locação reescreve essa coluna com o valor do *primeiro* degrau
ao salvar (`cadastros.tsx:878`) — um clique inocente derrubaria os meses anteriores.

**2. Data de vencimento não desloca; mês de referência desloca.** *"A vencer em 11/05/2025"* já é
o dia do pagamento. O `regime_pagamento` só entra quando o documento dá um **mês de uso**.

**3. `meta` só pela chave, nunca a coluna.** A regra antiga era *"nunca `meta`"*; agora é **`meta`
só pela chave que o alvo é dono, e só através de `mesclarMeta`**.

## Bugs achados hoje, ainda abertos

**`fichaDoContrato` conta mês fechado errado.** O diálogo diz *"1 desses meses já foi fechado"*
quando são **7**. Causa: `.eq("ativo", true)` na query de `resultado_congelado` — `ativo` é o
interruptor **"Ocultar o valor (congelar)"** do fechamento, não marca de linha válida; fechar um
mês normalmente grava `ativo: false`. O leitor canônico (`mesesFechados.server.ts`) filtra por
`fechado` e `.is("user_id", null)` e **nunca** por `ativo`. Conserto: trocar `.eq("ativo", true)`
por `.is("user_id", null)`. Uma linha. Não houve dano hoje, mas é justamente o aviso que existe
para a pessoa parar e pensar.

**A comparação de aluguel num contrato sem base** (ver ESTACIONAMENTO acima).

**A terceira forma de faixa — posição na série.** Precisa de coluna nova em `legal_faixas`,
mudança no `leitor-extrai.js`, e `fly deploy`. É uma operação do tamanho do passo 5, não um prompt
de Lovable.

## A fila, na ordem

1. **Decidir 60 ou 120 meses** no ESTACIONAMENTO — está aplicado como 120, desfazível.
2. **A pergunta ao financeiro** sobre dez/2024–abr/2025 no ACADEMIA (**R$ 190.000**).
3. **A terceira forma de faixa** — destrava os degraus do ESTACIONAMENTO e o erro de R$ 12.000.
4. **Uma faxina (prompt 24)**: o bug do `ativo`, a comparação de aluguel que deve se calar, e as
   ~14 miudezas das builds 18 a 23 — entre elas o `atualizar()` que faz a tela piscar
   "Carregando…" em ações que não mudam número, `paid_by_unit_id` declarado e nunca reescrito,
   duas linhas mortas (`cadastros.tsx:871` e `:601`), `cadastros.tsx:878`, e a rede de segurança
   dos testes do prompt 18 (o cliente falso descarta `.eq()`/`.in()`/`.is()`).
5. **Ler as três cadeias que faltam**: Taipas (contrato + renovação + averbação), MF63 (contrato +
   aditivo), e o contrato comercial avulso. **2 de 10 PDFs lidos.** O Taipas vai pedir cadeia de
   aditivos com vigências sobrepostas — peça que não existe.
6. **Fora do código:** certificado Santander vence **21/11/2026** (renovar em meados de outubro);
   troca da senha do `worker_banco` (três lugares, janela dedicada, logo após uma extração das
   06:10 bem-sucedida).

## Onde o leitor está, honestamente

Dois contratos lidos, duas formas diferentes de escalonamento, e o leitor acertou **16 de 16
campos**. O que ele ainda não sabe guardar é degrau por posição na série. Para o ACADEMIA o ciclo
está inteiro e não pede código novo; para o ESTACIONAMENTO falta uma coluna; para o Taipas, falta
uma peça.

