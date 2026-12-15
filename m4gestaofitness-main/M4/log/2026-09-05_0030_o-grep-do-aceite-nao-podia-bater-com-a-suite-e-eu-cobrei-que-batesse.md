---
data: 2026-09-05 00:30 UTC
titulo: O grep do aceite não PODIA bater com a suíte — e eu cobrei que batesse
estado: MEDIDO, nada implementado
---

- ⭐ **Fica registrado como correção do log `2026-09-05_0030_nada-a-somar-parou-de-ser-zero-e-o-comando-de-aceite-que-eu-nunca-rodei`**, que atribuiu os números errados dos aceites a «eu escrevo comando que nunca rodei». **É verdade, e é raso.** Medido agora, um dos comandos era pior que não-rodado: **era impossível de bater.**

## O que foi medido

- **Onde:** clone do Gustavo, `~/Downloads/m4-repo`, em `ebd7a7cd` (o merge do `CLAUDE.md`). ⚠️ **Clone parado nesse commit** — L86…L89 nasceram no Lovable e o `git pull` não roda pelo shell da ponte (sem chave SSH, §6 do `CLAUDE.md`). E **`vitest` não atravessa** (`node_modules` `darwin-arm64`, shell Linux arm64), então o total da suíte abaixo é o do registro, **não remedido agora**.

| medida | número |
|---|---|
| arquivos de teste (`find src -name "*.test.ts*"`) | **75** |
| linhas de declaração `it(` / `it.each` em qualquer indentação | **824** |
| o que `grep -rc "  it("` devolve | **824** — o **mesmo** |
| sítios **dinâmicos** (uma linha, muitos testes) | **6** |
| total da suíte no registro de 04/09 | **847** |
| **diferença estrutural** | **23** |

- ⭐ **Os 824 são linhas de código; os 847 são testes executados. São grandezas diferentes, e a diferença é fixa em 23** — não tem relação nenhuma com o que qualquer prompt escreveu naquele dia.

- **Os seis sítios dinâmicos, medidos um a um:**
  - `src/lib/care/__tests__/etiquetaOficial.test.ts:83` — `it.each(cantos)`, e `cantos` tem **4** entradas → **1 linha, 4 testes (+3)**
  - `src/lib/finance/__tests__/efeitoAportes.test.ts:47` — `it(\`…${c.modo}…\`)` dentro de laço
  - `src/lib/finance/__tests__/amortizacaoMonotonia.test.ts:63` — idem, laço aninhado (`ordem` × `reinvestir`)
  - `src/lib/finance/__tests__/inversaDescida.test.ts:44` — idem
  - `src/lib/finance/__tests__/proximosInversa.test.ts:20` e `:28` — idem
  - **Os cinco de laço somam os +20 restantes.**

## O erro meu, agora com a forma certa

- 🔴 **No aceite do L88 eu escrevi:** *«se o total não bater exatamente, NÃO explique a diferença: rode `grep -rc "  it(" src/**/*.test.ts` e me diga a contagem.»* **Esse comando não pode devolver o total da suíte.** Nunca pôde. Eu mandei o agente medir com uma régua que erra 23 por construção, e chamei de «não explique — meça».
- ⭐ **É pior que escrever comando que não rodei.** Escrever comando não-rodado produz um número errado. **Escrever comando incapaz de bater produz uma discrepância permanente que quem a receber vai tentar explicar** — e explicar diferença sem medir foi exatamente o que eu cobrei do agente no L86 (o *«close enough to be a minor rounding issue»* entre 843 e 844). **A pergunta que ele não sabia responder foi eu que tornei irrespondível.**
- ⚠️ **E resolve o 843 × 844 pendente:** não há o que explicar entre um número de `grep` e um número de `vitest`. **Eram grandezas diferentes desde o começo.** Fica fechado por medição, não por explicação.
- ⚠️ **Um detalhe que eu teria errado se tivesse calculado em vez de medir:** eu supus que `grep -c "  it("` perderia os 10 `it(` indentados com 4 ou 6 espaços, e cheguei a escrever 814. **É falso** — `grep -c` conta *linha que contém* a sequência, e `    it(` contém `  it(`. Os dois números são **824**. **Cálculo de cabeça sobre comportamento de ferramenta é estimativa, e estimativa não entra em aceite.**

## A regra que sai daqui

- ⭐ **Aceite que compara dois números tem de dizer qual ferramenta produziu cada um — e as duas ferramentas têm de contar a mesma coisa.** `grep` conta linha; `vitest` conta teste; teste gerado em laço quebra a igualdade. Onde a igualdade não existe, o aceite pede **o número de uma régua só**, ou pede a **variação** («era 847, espero 852»), nunca a coincidência entre duas.
- ⭐ **E a versão curta, para o `CLAUDE.md`:** *o comando do aceite tem de ser exatamente um que eu rodei* **— e antes disso, um que possa dar a resposta que estou pedindo.**

## Pendências desta medição

- ⏳ **`CLAUDE.md` §1 ainda não tem esta regra.** A que está lá («número de aceite não arredonda») cobre o caso do arredondamento, não o da régua impossível. **Entra na próxima edição do arquivo, junto com o total de testes atualizado (856 depois do L89).**
- ⏳ **O clone do Mac está em `ebd7a7cd`** e não vê L86…L89. Quando o Gustavo puxar, vale remedir os 824 — o número muda, a diferença de 23 não deve mudar (nenhum prompt desde então criou sítio dinâmico).
