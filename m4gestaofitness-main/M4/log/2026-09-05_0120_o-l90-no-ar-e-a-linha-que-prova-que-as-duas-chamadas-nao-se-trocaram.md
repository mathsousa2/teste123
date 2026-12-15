---
data: 2026-09-05 01:20 UTC
titulo: O L90 no ar — e a linha que prova que as duas chamadas não se trocaram
estado: NO AR, commit b7dc4114
---

- **Publicado pelo Gustavo e conferido por mim em `m4gestaofitness.com.br`**, com o `public/sw.js`
  desregistrado e os `caches` limpos antes (§6). ⭐ **E lendo duas vezes**: a primeira leitura
  devolveu «M4 Legal / Jurídico» — a página no meio do carregamento —, a segunda devolveu a ficha
  inteira. É a regra que eu tinha quebrado às 00:52 e agora apliquei.

## O que a produção mostra

| tela | medido |
|---|---|
| ficha IPTU · Aricanduva | **«Aricanduva · 1 documento · 1 página»** |
| ficha Locação · ESTACIONAMENTO | **«Rio das Pedras · ESTACIONAMENTO · 1 documento · 8 páginas»** |
| árvore, nível 1 | `ARI · 1 IPTU` · `RDP · 2 contratos · 1 IPTU · R$ 61.857,57/mês` · `TAI · nada guardado` |
| faixa de resumo | 4 documentos · 5 arquivos · 33 páginas lidas · de 45 campos e degraus |

- ⭐ **A segunda linha é a prova que interessa.** Com «1 documento e 1 página» um `plural()` ligado
  ao número errado seria invisível. Com **1 documento e 8 páginas na mesma frase**, singular e
  plural aparecem lado a lado: as duas chamadas estão ligadas aos números certos e não se trocaram.

## E o que NÃO podia mudar, medido na mesma tela

```
no cadastro: 3 degraus · confere
no cadastro: 120 meses · confere
este cadastro tem 3 faixas de escalonamento — o valor acima é só o da primeira
3 de 3 conferem
```

- ⭐ Os três primeiros passam por `contar` agora; **saíram palavra por palavra iguais.** O quarto
  não foi tocado e serve de controle.

## O estado depois desta rodada

- **L86, L87, L88, L89 e L90 estão no ar e conferidos na tela.** Nenhum deles tinha sido visto por
  ninguém antes das 00:30 de hoje.
- **Suíte: 75 arquivos, 863 testes.**
- **Impressões digitais do banco: nada mexeu nelas** — o L90 não tocou em migration, função nem
  policy. Os números do §7 do `CLAUDE.md` seguem válidos.

## Pendências

- ⏳ **`CLAUDE.md` está devendo cinco entradas** e é a próxima coisa que vale fazer, porque todas as
  cinco saíram de erro medido nesta sessão:
  1. **uma leitura de DOM sozinha não é medição** — medição é a leitura que se repete e não muda;
  2. o `execute_javascript` da ponte roda em **mundo isolado** e **volta antes da promise**; a
     técnica que funciona é injetar `<script>` no mundo principal, capturar `confirm` e **trancar
     `fetch`**, com um **controle** que prove que a armadilha pega server fn;
  3. **o aceite pede VARIAÇÃO sobre base medida**, ou um número de uma régua só — nunca a
     coincidência entre duas réguas que contam coisas diferentes;
  4. **`grep` acha candidato, não afirma defeito**: entre o `grep` e «isto está errado» tem de haver
     a leitura do arquivo;
  5. o total **75 arquivos / 863 testes**.
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão do Gustavo.
- ⏳ **O seletor de papel do painel de continuação** — só aparece com arquivo anexado; falta ver.
- ⏳ **Os ~40 ternários de plural do Finance e do Care** — dívida declarada no L90.
- ⏳ **P7** (só a data e o NL) × **P3–P6** (conciliação de dois lados).

