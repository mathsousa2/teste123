---
data: 2026-09-09
titulo: A segunda fonte acorda o motor — contraparte, prova × pista, e a hierarquia corrigida na tela
estado: commitado em `4be3888c`, ramificação `saldo-e-contrapartes`, nada no `main`
---

## O que mudou

`ordem.ts` estava escrito, testado e **chamado por ninguém** — só o teste dele o
importava. Com uma fonte só não há o que arbitrar. Com `contraparte`, há.

## Medições que decidiram o desenho

Sobre as 11.985 transações e os 9 cadastros de `banco_contrapartes`:

| | por CNPJ | por nome |
|---|---|---|
| TotalPass, Wellhub, 4 fornecedores | 53 | 0 |
| **LEPADA** | **0** | **90** |
| Aricanduva | 23 | 53 |
| Padaria Rosas de Ouro | **0** | **0** |

- 🔴 **O CNPJ está sempre no `complemento`, nunca no campo `documento`.** Medido:
  `documento` deu ZERO para as nove. Procurar no campo com o nome certo teria
  devolvido «nada» em todas.
- 🔴 **O complemento da LEPADA é a palavra «lepada», zero dígitos** — 90 linhas e
  R$ 864.342,28 que uma fonte só-por-CNPJ não veria.
- ⭐ **O caso do `PARES_MEDIDOS` existe mesmo:** quatro linhas de R$ 66.193,32 e
  onze de R$ 20.189,48, todas com `complemento = "lepada"`, todas explicadas
  também pelo cadastro do FGI. O `cadastro` vence pela ordem.

## A mudança de desenho: força é da LEITURA, não da fonte

`FORCA_DA_FONTE.contraparte` era `"prova"`, com o motivo certo — documento não
trunca. Mas a mesma fonte casa por NOME, que é substring, e substring em nome já
custou R$ 25.666,39 («ACADEMIA GAVIOES FRANQUEA» virou empresa do grupo).

`Leitura` ganhou `forca?: Forca`, e `arbitrar` prefere a da leitura:
**documento → prova; nome → pista.**

⚠️ Sem isso, as 90 linhas da LEPADA entrariam em confirmação de lote com carimbo
de prova, por substring.

## O sinal entra na chave do cartão

`lerCadastro` casa por direção antes de casar por valor; `lerContraparte` **não**.
Sem o sinal na chave, a LEPADA faria um cartão com entrada e saída — e
`destinosPara` (banco.ts:214) corta a oferta para «Linha do DRE» e «Não é DRE»
quando os sinais se misturam. O cartão prometeria mais do que entrega.

## 🔴 Erro do assistente: eu criei um defeito de hierarquia e só vi renderizando

Pus um aviso âmbar «Isto é pista, não prova: confira antes de classificar tudo de
uma vez» em todo cartão que não fosse prova. Na tela renderizada ele saiu em
**SEIS dos oito cartões** — o denominador, não a exceção — e empurrou para baixo
o aviso da despesa fixa, que é decisão de dinheiro de verdade.

⚠️ **E era redundante por outro motivo que eu deveria ter notado antes de
escrever:** neste painel não existe confirmação em lote. Todo cartão passa pelo
botão «Classificar», que é da pessoa. Dizer «confira antes» a quem já vai
conferir é ruído com cara de cuidado.

⭐ Ficou só o **degrau mudo**, que diz um fato novo («a fonte mais forte não
respondeu, esta proposta caiu aqui por acidente»). Âmbar voltou a significar «aja
nisto»: são quatro na tela, e cada uma pede uma ação — a competência do Wellhub,
as duas recusas, e a contagem dobrada da fixa.

**A lição:** o aviso que aparece em quase tudo não avisa nada. E foi a rota
descartável que mostrou — o número de vezes que um aviso aparece não se enxerga
lendo o código que o escreve.

## Registrado sem conserto

- ⚠️ **`Padaria Rosas de Ouro` não casa por caminho nenhum** — nem CNPJ nem nome,
  em 11.985 linhas. Ou o documento semeado está errado, ou ela não transaciona
  direto com Rio das Pedras. Cadastro que não pega nada merece segunda leitura.
- As seis fontes restantes: `historico` e `par`/`lote` não precisam de tabela
  nova; `cronograma` tem 420 parcelas prontas; `contrato` só tem 13 campos
  conferidos; `pessoa` tem `banco_conciliacoes` VAZIA — é a primeira na ordem e a
  última a construir, porque só sabe o que alguém já respondeu.
