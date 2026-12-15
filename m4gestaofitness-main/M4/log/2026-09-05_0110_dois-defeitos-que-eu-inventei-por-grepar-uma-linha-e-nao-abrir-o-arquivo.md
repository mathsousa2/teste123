---
data: 2026-09-05 01:10 UTC
titulo: Dois defeitos que eu inventei por grepar uma linha e não abrir o arquivo
estado: PROMPT L90 ESCRITO, não enviado
---

- **Corrige o log `2026-09-05_0052`**, onde listei nove lugares latentes de concordância no M4
  Legal. **Dois deles não existem**, e eu os anunciei com número de linha, o que os fez parecer
  medidos.

## O erro

- 🔴 **Eu disse ao Gustavo:** *«o mais perto de aparecer é o `ficha.ts:72` — quando confirmar 10 dos
  11 campos, a tela vai dizer "Confirmar 1 campos"».* **É falso.** O arquivo diz:

  ```ts
  export function rotuloBotaoLote(quantos: number): string {
    if (quantos === 1) return "Confirmar 1 campo de confiança alta";
    return `Confirmar ${quantos} campos de confiança alta`;
  }
  ```

  **A guarda está na linha 71.** O meu `grep` casou a linha 72 — o ramo do plural — e eu levei o
  ramo como se fosse a função.

- 🔴 **O mesmo em `comparacao.ts:350`**, que eu listei como «gabarito em que sobre 1 fora da
  comparação». O `avisoDeLimites` tem `fora === 1 ? "Não olha o outro campo lido…" : …` **duas
  linhas acima**. Também já estava certo.

- ⚠️ **E um erro de sinal contrário, no mesmo grep:** o filtro `grep -v '? "'` que eu usei para
  tirar as linhas já corrigidas **escondeu uma linha REAL** — a etapa «Enviado» do
  `LegalMarcaBotao.tsx` trata «documento/documentos» com ternário **e não trata «páginas» na mesma
  expressão**. O filtro que removia falsos positivos criou um falso negativo.

## A causa, e ela é reincidente nesta sessão

- ⭐ **`grep` casa LINHA; código tem SENTENÇA.** Um ternário de concordância ocupa duas ou três
  linhas, e a linha que contém a palavra no plural é, quase sempre, **o ramo do plural de uma
  guarda que existe logo acima.** Grepar por «substantivo no plural» é uma régua que devolve
  exatamente os casos certos como se fossem errados.
- ⚠️ **É a TERCEIRA vez na mesma sessão que uma medição de uma linha só me dá resposta errada:**
  1. `grep -c "armadilha para quem passa depois"` deu 0 porque a frase cruza uma quebra de linha;
  2. `grep -rc "  it("` nunca poderia bater com o total do `vitest` (log das 00:30);
  3. agora, dois «defeitos» que são guardas corretas.
- 🔴 **E a regra que eu violei já está escrita, no §1 do `CLAUDE.md`:** *«Antes de escrever prompt,
  leia o arquivo INTEIRO que ele vai mexer — do repositório, não uma cópia.»* Eu falei dos arquivos
  **antes** de os abrir. Quando abri os seis para escrever o L90, os dois falsos caíram no primeiro
  minuto.
- ⭐ **A generalização que falta:** *`grep` serve para ACHAR candidato, nunca para AFIRMAR defeito.
  Entre o `grep` e a frase «isto está errado» tem de haver a leitura do arquivo.*

## O inventário verdadeiro — doze lugares, todos lidos no arquivo

| # | arquivo | onde | texto |
|---|---|---|---|
| 1–2 | `contratos_.$contratoId.tsx` | cabeçalho | `documentos` e `páginas` — **o único visível na tela hoje** |
| 3 | `contratos_.$contratoId.tsx` | diálogo de correção | `${proposta.meses} meses` |
| 4 | `contratos.tsx` | `legendaDoContrato` | `+${docs.length - 3} documentos` |
| 5–6 | `upload.ts` | `marcaLegal` | `${e.paginasTotal} páginas` (2×) |
| 7–8 | `upload.ts` | `blocoEstadoCadeia` | `${e.paginasTotal} páginas` (2×) |
| 9–10 | `LegalMarcaBotao.tsx` | etapas «Enviado» e «Lido» | `páginas` e `páginas lidas` |
| 11 | `escalonamento.ts` | `frasesDoVeredito`, ramo `confere` | `${v.degraus} degraus` |
| 12 | `comparacao.ts` | `compararCampo`, `prazo_meses` | `${derivado} meses` e `${campo.valorNum} meses` |

- ⭐ **Onde o defeito se esconde, medido:** o ramo `diverge` de `frasesDoVeredito` guarda as duas
  palavras e o ramo `confere`, na mesma função, não guarda nenhuma. E a etapa «Enviado» do balão
  guarda uma palavra e não guarda a outra **na mesma expressão.** Não é arquivo esquecido — é
  **ramo** esquecido.

## O prompt L90

- **Cria `src/lib/legal/plural.ts`** com `plural(n, um, muitos)` e `contar(n, um, muitos)`.
  🔴 **Sem NENHUM import**: `comparacao.ts` precisa dele e quase todo o M4 Legal importa
  `comparacao.ts` — um import ali fecharia ciclo. O grafo medido é
  `comparacao → escalonamento → upload → ficha`, com `contagem` pendurado em `comparacao`.
- **A regra é `n === 1`, não `n > 1`** — em português zero é plural. É a mesma dos ~40 ternários que
  já existem; **não é convenção nova, é a que já está lá, com nome e teste.**
- ⏳ **Os ~40 ternários do Finance e do Care ficam.** Dívida declarada no próprio prompt.
- **Sete `it(` novos**, e o aceite pede **863** (era 856 depois do L89). ⭐ **E o aceite já carrega a
  regra das 00:30:** se o total não bater, o prompt manda colar **os nomes dos testes novos como o
  vitest os imprimiu** — a mesma régua que produziu o total — e diz explicitamente que um número de
  `grep` não explica um número de `vitest`.

## Pendências

- ⏳ **L90 escrito, não enviado.**
- ⏳ **`CLAUDE.md`** acumula agora quatro regras novas: a leitura de DOM repetida, o mundo isolado
  do `execute_javascript` + a técnica do script no mundo principal, a régua do aceite (00:30) e o
  `grep` que acha mas não afirma (esta). Mais o total de testes.
- ⏳ **P7** × **P3–P6**.

