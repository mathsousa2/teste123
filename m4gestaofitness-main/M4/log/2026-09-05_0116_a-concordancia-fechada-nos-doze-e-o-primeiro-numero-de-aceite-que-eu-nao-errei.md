---
data: 2026-09-05 01:16 UTC
titulo: A concordância fechada nos doze — e o primeiro número de aceite que eu não errei
estado: EM PREVIEW, falta publicar
---

- **L90 aplicado.** Conferido pelo `get_diff` do MCP (commit `b7dc4114`, «Adicionou plural.ts e 12
  textos»), pela leitura dos arquivos e **pela tela do preview** — que é justamente o que o agente
  do Lovable não consegue fazer.

## O que entrou

- **`src/lib/legal/plural.ts`**, novo, com `plural(n, um, muitos)` e `contar(n, um, muitos)`.
  🔴 **Zero imports — lido no arquivo, não no relatório.** É o que o mantém importável por
  `comparacao.ts` sem fechar ciclo (`comparacao → escalonamento → upload → ficha`, com `contagem`
  pendurado em `comparacao`). O `tsc --noEmit` saiu 0, sem reclamação de ciclo.
- **Oito arquivos tocados**, exatamente os do escopo. **Nada fora dele** no diff: `ficha.ts` não foi
  aberto, o `fora === 1` de `avisoDeLimites` não mudou, o ramo `diverge` de `frasesDoVeredito` não
  mudou, nenhuma migration, nada de Finance nem de Care.
- **Suíte: 75 arquivos, 863 testes, todos passando.** `bun run build` exit 0.

## As medições na tela — preview, conferidas por mim

| ficha | subtítulo medido |
|---|---|
| IPTU · Aricanduva | **«Aricanduva · 1 documento · 1 página»** |
| Locação · ESTACIONAMENTO | **«Rio das Pedras · ESTACIONAMENTO · 1 documento · 8 páginas»** |

- ⭐ **A segunda vale mais que a primeira.** Com 1 e 1 um `plural()` trocado com o outro seria
  invisível; com **1 documento e 8 páginas na mesma linha**, singular e plural aparecem lado a
  lado e provam que cada chamada está ligada ao número certo.
- **E o que NÃO podia mudar não mudou, medido na mesma tela:** `no cadastro: 3 degraus · confere`,
  `no cadastro: 120 meses · confere`, `este cadastro tem 3 faixas de escalonamento`.
- ⚠️ **O agente disse que não conseguiu abrir a tela** (`signed_out` sob `/legal`) **em vez de
  descrever tela que não viu.** É o comportamento que o aceite pedia desde o L86.

## O arame que já existia e eu não tinha visto

- ⭐ Três testes ANTIGOS do `blocoEstadoCadeia` e um do `marcaLegal` já fixavam as strings do caso
  plural — `"2 documentos, 23 páginas"`, `"8 de 23 páginas"`, `"1 documento"`,
  `"2 documentos · 23 páginas"`. **Eles são o arame de tropeço deste refactor e eu não precisei
  construir nenhum:** se `contar` mudasse qualquer texto de `n ≠ 1`, os quatro quebrariam.
  ⚠️ Vale como lição de escopo: **antes de escrever teste novo, procure o teste que já prende o
  comportamento que você vai mexer.**

## O número do aceite — o primeiro que não precisou de correção

- 🔴 **Foram cinco números errados meus nesta sessão**, e a causa foi identificada em dois passos:
  primeiro «escrevo comando de aceite que nunca rodei» (log das 00:30), depois, medindo, algo pior
  — **um dos comandos era incapaz de bater** (`grep -rc "  it("` × `vitest`: 824 × 847, diferença
  fixa de 23 por causa de seis sítios que geram teste em laço).
- ⭐ **O L90 usou outra régua e acertou: variação sobre uma linha de base medida.** «Era 856 depois
  do L89; este prompt acrescenta 7 `it(`; espero 863.» Saiu **863**. E o aceite mandava, no caso de
  não bater, **colar os nomes dos testes como o vitest os imprimiu** — a mesma régua que produziu o
  total —, dizendo explícito que número de `grep` não explica número de `vitest`.
- ⭐ **A regra, curta:** *o aceite pede a VARIAÇÃO sobre uma base medida, ou um número de uma régua
  só. Nunca a coincidência entre duas réguas que contam coisas diferentes.*

## Pendências

- ⏳ **L90 está em preview. Falta publicar.**
- ⏳ **Publicado, conferir em produção** a mesma linha da Aricanduva — ⚠️ desregistrando o
  `public/sw.js` e limpando `caches` antes.
- ⏳ **`CLAUDE.md`** acumula agora cinco entradas: leitura de DOM repetida; mundo isolado do
  `execute_javascript` e a técnica do script no mundo principal com armadilha de `fetch` + controle;
  a régua do aceite; `grep` acha mas não afirma; e o total **75 arquivos / 863 testes**.
- ⏳ **Os ~40 ternários de plural do Finance e do Care** — dívida declarada dentro do próprio L90.
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão do Gustavo.
- ⏳ **P7** (só a data e o NL) × **P3–P6** (conciliação de dois lados).

