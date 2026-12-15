---
data: 2026-10-14 16:07 UTC
titulo: Calculadora BTS — barra «Projeto» fixa na seção Players e retorno anual padronizado no composto
estado: COMMIT NO RAMO bts-retorno-projeto (e618ecba), preview da Vercel; NÃO no main, falta PR
resumo: na conta inversa só se via o retorno do player; o do projeto ficava no Resultado. Mockup com 3 opções, Gustavo escolheu a A (barra fixa) e mandou padronizar o composto. «Cap rate simples · composto» saiu da tela; a.a. é sempre (1 + a.m.)^12 − 1; cap simples só na dica e no PDF/PNG/texto
area: ferramentas
tipo: registro
---

- **O problema, nas palavras do Gustavo** — «quando estou na conta inversa definindo os alugueis eu tenho o percentual de retorno sobre a academia (…) mas não tenho do projeto, o que me faz ter que ficar descendo pra ver».
- **Mockup com 3 opções** (artifact https://claude.ai/artifact/Y4rewL7dMnauTnpJQe6RMT): A barra fixa no rodapé; B linha «↳ Projeto» embaixo de cada campo com delta em p.p. e peso; C mini-tabela por player. **Decisão do Gustavo: «vai com a A e padroniza o composto».**
- ⭐ **Por que a A** — vale para os 3 players e para Shell e Turn Key de uma vez, sem crescer os cards.
- **Implementação** — `BarraProjeto` em `src/routes/ferramentas.bts.tsx`: `sticky bottom-0` como último filho da `Secao` Players, então fica presa enquanto a seção está na tela e some quando ela sai. Só aparece com 2+ players (com 1, o card do player já é o projeto). Mostra `aluTotal`/mês, `yieldMensal` a.m. e `capComposto` a.a. sobre `invTotal`, de `calcularPrimario` e `calcularSecundario`; o cap simples vai no `title`.
- **A inconsistência que motivou a padronização** — o player mostrava «1,00% a.m. · 12,7% a.a.» (composto) e o Resultado mostrava «Cap rate 12,0% simples · 12,7% composto». Eram dois números para a mesma taxa.
- **Padrão adotado** — % a.m. é o número da negociação; «a.a.» é sempre o composto, (1 + a.m.)^12 − 1; o cap simples (12 × a.m.) sai da tela.
  - Resultado: «Yield mensal · Retorno anual», com o cap simples na dica.
  - Lista de opções (`LinhaOpcao`): «cap X%» → «X% a.a.».
  - PDF (`BtsPropostaPrint.tsx`), PNG (`btsPng.ts`) e texto (`btsExport.ts`): «X% a.a. (cap Y% simples)». Antes o PDF e o PNG diziam «cap 12,0% / 12,7%», sem rótulo.
  - O cálculo em `bts.ts` não mudou (`capSimples`/`capComposto` continuam).
- **Medição** — `tsc --noEmit`: 29 erros fora de `tela-teste-*`, os mesmos 29 do `main` (medido com stash). Nenhum é nos arquivos tocados. `vitest` em `src/lib/tools`: 4 arquivos, 66 testes passando. Nenhum teste fixa os textos trocados.
- ⚠️ **Não medido** — a barra não foi vista renderizada. Falta abrir o preview `m4-repo-git-bts-retorno-projeto-m4-gestao-fitness.vercel.app/ferramentas/bts` com 2 players, rolar Players e conferir no celular. Os testes não rodaram em pasta limpa (`git archive`), só no clone.
- **Reversibilidade** — total: um commit só no ramo, sem banco, sem migration.
- ⚠️ **Pendência** — o Gustavo abre o PR do ramo `bts-retorno-projeto` depois de ver o preview.
