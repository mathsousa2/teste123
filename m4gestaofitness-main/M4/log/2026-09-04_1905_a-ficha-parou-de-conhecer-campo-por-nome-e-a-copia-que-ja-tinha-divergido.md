---
data: 2026-09-04 19:05 UTC
titulo: A ficha parou de conhecer campo por nome, e a cópia que já tinha divergido em três de oito
estado: EM PREVIEW E CONFERIDO NA TELA POR MIM — L83, L84 e L85 não publicados
---

## O defeito, achado olhando a tela publicada

Com o Chrome do Gustavo, na ficha do IPTU, os títulos dos cartões eram:

```
AREA_CONSTRUIDA · AREA_TERRENO · CADASTRO_IMOVEL · TOTAL_A_PAGAR · VENCIMENTO_PRIMEIRA · …
```

🔴 **O nome da coluna do banco, mostrado para a pessoa que ia conferir.** Na locação, no mesmo
lugar, «ALUGUEL MENSAL». A diferença era `CAMPO_LABEL` em `ficha.ts`: **os oito nomes da
locação e mais nenhum**, com `rotuloCampo` caindo para o nome cru.

### 🔴 E as duas fontes já tinham divergido

`legal_gabaritos.rotulo` tem os **19** rótulos, no banco, desde o L73 — e três dos oito da
locação não batiam com o código:

| campo | no código | no banco |
|---|---|---|
| `prazo_meses` | «Prazo» | **«Prazo em meses»** |
| `dia_vencimento` | «Dia de vencimento» | **«Dia do vencimento»** |
| `imovel_matricula` | «Matrícula» | **«Matrícula do imóvel»** |

⭐ É a regra que o desenho das 15:15 escreveu, cumprindo-se sozinha: *onde os dois guardam a
mesma coisa, uma delas é cópia — **e cópia diverge***. **Divergiu em três de oito, e ninguém
notou** porque a tela mostrava a cópia.

## L85 — o mesmo movimento que o leitor fez, agora na tela

⭐ É o L73→L76 aplicado à ficha: *«o leitor parou de conhecer campo por nome»*, agora **«a ficha
parou de conhecer campo por nome»**.

- **Apagados:** `CampoLegal`, `CAMPO_ORDEM`, `CAMPO_LABEL`. Zero linhas nos dois greps.
- `rotuloCampo(campo, rotulos?)` e `ordenarCampos(campos, ordem?)` recebem o gabarito.
- `fichaDoContrato` lê `perfil` e busca `legal_gabaritos` **dentro do `Promise.all` que já
  existia** — nenhuma ida a mais em série.
- 🔴 **Erro da consulta vira `null`, não `[]`.** Gabarito vazio e gabarito que não consegui ler
  não são a mesma coisa.
- ⭐ **Sem gabarito, a tela mostra o NOME DO CAMPO.** É feio, e é honesto — melhor que inventar
  um rótulo bonito.
- `EntradaVeredito` ganhou `rotulos?`, repassado; `listContratos` **intacto** (só conta
  divergências, não nomeia nenhuma).
- **75 arquivos / 837 testes, todos passando.** Build exit 0.

### Os dois testes que mudaram, e por que não foi «alterar teste para caber»

`CAMPO_ORDEM.length === 8` e `rotuloCampo("dia_vencimento") === "Dia de vencimento"`
**afirmavam a fonte que estava sendo removida** — não descreviam comportamento. Trocados por:
sem gabarito devolve o nome do campo; com gabarito devolve o rótulo do gabarito.

## ⭐ Conferido na tela, por mim, pelo Chrome do Gustavo

**IPTU da RDP** — os onze, na ordem do gabarito, **sem nenhum underscore**:

> EXERCÍCIO · TOTAL A PAGAR · VENCIMENTO DA 1ª · CADASTRO DO IMÓVEL · NÚMERO DA NOTIFICAÇÃO ·
> ENDEREÇO DO IMÓVEL · CONTRIBUINTE · SOLICITANTE · USO DO IMÓVEL · ÁREA CONSTRUÍDA ·
> ÁREA DO TERRENO

Placar do Cadastro: **«1 de 3 divergem»**.

**Locação ACADEMIA** — os oito, com os três rótulos corrigidos pelo banco:

> ALUGUEL MENSAL · INÍCIO DA VIGÊNCIA · **PRAZO EM MESES** · ÍNDICE DE REAJUSTE ·
> **DIA DO VENCIMENTO** · LOCADOR · ENDEREÇO DO IMÓVEL · **MATRÍCULA DO IMÓVEL**

Placar do Cadastro: **«4 de 4 conferem»** — inalterado.

## ⚠️ Duas coisas do L84 que precisam ficar registradas

1. **O agente disse «não consegui abrir as telas» nas duas vezes** (L84 e L85) — o ambiente de
   navegação dele está `signed_out`. ⭐ **Não descreveu tela nenhuma.** Mediu por outro caminho
   e disse qual.
2. ⚠️ **Mas medir por outro caminho não é a mesma medição.** No L84 ele rodou `compararCampo`
   num script e reportou `{confere:2, diverge:1}` para a locação — **a tela diz «4 de 4
   conferem»**. O script dele não passou o `regime` gravado, e sem o deslocamento o
   `inicio_vigencia` aparece divergindo. **A conclusão («idêntico ao de antes») calhou de estar
   certa; o número não era o da tela.**

## ⚠️ Um desvio declarado pelo agente

No `contratos_.$contratoId.tsx` os dois mapas ficaram **sem `useMemo`**: o ponto onde entram
está **depois dos `return` antecipados** da tela, e hook depois de return condicional é
proibido pelo React. **Ele escreveu com `useMemo`, percebeu sozinho e corrigiu antes de rodar.**
São montados uma vez por render, nunca dentro do `map` dos cartões.

## Pendências

- ⏳ **L86 — o `AVISO_LIMITES`.** A frase *«Esta comparação olha quatro coisas: o valor mensal,
  o mês de início, a quantidade de meses e os degraus de valor…»* é impressa nas DUAS fichas.
  🔴 **No IPTU ela está errada em todas as cláusulas** — ali a comparação olha exercício, total
  a pagar e vencimento, e carência/escalonamento/aditivo não existem. ⭐ **Pior que as catorze
  do L68: aquelas descreviam estado, esta descreve o que a comparação FAZ** — quem lê conclui
  que a divergência logo acima nem está coberta. Sai de `CAMPOS_COMPARADOS` ∩ gabarito da
  categoria, mais degraus se a cadeia tem faixas e a ressalva de aditivos se tem mais de um
  documento. **Dado, não `if (perfil)`.**
- ⏳ **Publicar L83, L84 e L85.**
- ⏳ **P2** (documento em cadeia existente) e **P3 a P7**.
- ⏳ **O «R$ 0,00/mês» da Aricanduva** — não confirmado em tela.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`).
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
