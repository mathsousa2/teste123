---
data: 2026-09-03 19:05 UTC
titulo: O leitor parou de conhecer campo por nome — e a área do IPTU sairia 1
estado: ESCRITO E CONFERIDO NO MAC, falta o fly deploy (ato do Gustavo)
---

## L73 — conferido no banco, item por item

- Migration aplicada de índice **27** no `__drizzle_migrations`, ou seja o arquivo `0026`.
- `legal_worker_gabarito(_perfil)` agora devolve **8 colunas**: as 6 de antes mais
  `min_num numeric` e `max_num numeric`.
- 🔴 **ACL idêntica à de antes do `DROP`:**
  `postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`.
- **`15 · 0 · 23`** — funções `legal_worker_*`, alcançáveis por `anon`, policies `legal%`.
  ⭐ Conferi `authenticated` também: **0**.
- 🔴 **md5 das outras 14 funções: `eab11d8a48d8757c8fcc19cd76e2bee2`, igual.** Só a
  `gabarito` mudou.
- Gabarito intacto: texto `12f6c5a31c139104a25b43cdac12f209`, faixa
  `f9296bf44738fc88fbe05ce619cbbe0a`, **19 linhas**. Policies `c3cfb4422bf0c14078214d8d9ab68964`.
  Dados `16 · 7 · 3 · 2`.
- ⭐ **Segunda pergunta feita:** «quantas outras têm a mesma forma?». **As 15 funções
  `legal_worker_*` estão com a ACL certa, sem exceção.** Nada mais mudou: 135 funções,
  159 policies, 82 tabelas, 82 com RLS.

## O leitor: o que saiu do código e virou dado

`~/worker-banco/leitor-extrai.js` foi de **687 para 799 linhas**; `agenda-leitor.js` de
**233 para 238**. O `fly deploy` é do Gustavo e **ainda não foi feito**.

| o que era | onde está agora |
|---|---|
| `const CAMPOS` — array literal de 8 pares, linha 112 | `legal_worker_gabarito(perfil)` |
| `const INSTRUCAO` — 75 linhas de prosa de locação, linha 331 | `legal_worker_perfil(perfil)` + o que é de toda categoria, em código |
| `switch (campo)` com `1..600` e `1..31` dentro, linha 243 | `tipo` diz como converter, `min_num`/`max_num` dizem entre que valores |
| `for (const [nome] of CAMPOS)`, linha 557 | `for (const ficha of GABARITO)` |
| o `enum` do esquema JSON, linha 274 | `GABARITO.map((g) => g.campo)` |

- **`--perfil` é obrigatório e o leitor PARA sem ele.** Cair num padrão `locacao` leria uma
  Notificação de IPTU com preâmbulo de contrato e devolveria ficha inteira, plausível e
  errada, sem ninguém ver. Os dois arquivos sobem no mesmo deploy, então nunca existe
  versão que mande um sem o outro.
- ⚠️ **`legal_worker_extrair_pegar()` devolvia `perfil` desde a migration 0019 e ninguém
  vinha buscar** — o `SELECT` do `agenda-leitor.js` nomeia coluna por coluna. A categoria
  ficou no retorno da função, sem leitor, desde então.
- **`usa_faixas = false` tira a lista `faixas` do esquema inteiro** (de `properties` e de
  `required`), e o bloco que grava faixas nem roda. O que não está no esquema o modelo não
  inventa — é o campo da ficha fazendo o trabalho de um `if (perfil)`.
- ⭐ **`numeric` do Postgres chega como STRING** no node-postgres: `min_num` vem `"600"`.
  Comparar string com número funciona por coerção, ou seja funciona por sorte. Converte na
  entrada.

## A prova, medida — não «deve funcionar»

- **As 19 conversões da locação batem uma a uma** com as de antes, inclusive as bordas que
  provam que a faixa veio da tabela como número: `prazo_meses` 600→600, 601→null, 0→null;
  `dia_vencimento` 31→31, 32→null; `30/02/2025`→null.
- **Diff do prompt de locação, hoje → depois: quatro coisas e nada mais.**
  1. `"Se o contrato diz o prazo"` → `"Se o documento diz o prazo"`, na regra fixa.
  2. **+11 linhas: a lista dos campos** (ver abaixo).
  3. ⚠️ **−3 linhas em branco** dentro do `regra_data`.
  4. O resto, byte a byte igual.
- **Diff do esquema da ferramenta: quatro descrições**, todas neutralizações de texto que
  era regra de locação (`description` da ferramenta, e as três do bloco `datas`, que diziam
  «a do FECHO, antes das assinaturas»). **O `enum` dos 8 campos saiu idêntico.**
- **Esquema do IPTU:** `required: campos, datas` — sem `faixas` —, 11 campos no `enum`.

## ⭐ Por que os campos passaram a ir no prompt — e não era opcional

**A segunda coluna do `CAMPOS` nunca era usada.** O modelo via só o NOME do campo no `enum`
e adivinhava o resto. Para a locação quase não fazia falta. Para o IPTU faz toda: sem
*«o SQL, onze dígitos no formato 999.999.9999-9»*, sem *«solicitante NÃO é o contribuinte:
quase sempre é outra pessoa»* e sem *«TOTAL A PAGAR não é o "imposto a pagar" do
demonstrativo predial»*, a ficha sai trocada. O `o_que_procurar` do gabarito passa a ser
lido de verdade.

⚠️ **Para a locação isso é mudança real de prompt**, ainda que os textos sejam cópia literal
das descrições mortas. Está medida e está acima.

## 🔴 Achado: a área do IPTU sairia **1**

`area_construida` e `area_terreno` são `tipo: numero`, e `numero` cai em `inteiro()`, que
faz `match(/\d+/)` — pega a **primeira corrida de dígitos**.

```
area_construida  "1.234,50 m2"  ->  { num: 1 }
```

- 🔴 **Não falha alto: grava `1` e a tela mostra «1 m²» com cara de leitura certa.** É pior
  que «não sei»: é número errado com aparência de número certo.
- ⚠️ **É latente, não está no ar:** nenhum IPTU foi lido ainda — a fila está vazia e as duas
  cadeias existentes são de locação. Mas o primeiro IPTU lido produziria isso.
- **Não consertei.** Mudar a conversão de um sistema que funciona, dentro de um refactor
  cujo objetivo é *não* mudar comportamento, é como se cria regressão sem perceber.
  ⏳ Fica para uma decisão do Gustavo, com três saídas: `tipo` novo (`decimal` → `numeroBR`),
  ou `area_*` viram `moeda`, ou `numero` passa a usar `numeroBR` com a faixa.
- `total_a_pagar "R$ 4.689,00"` → **4689**, certo (é `moeda`).

## ⚠️ Outros dois achados menores

- **As linhas em branco sumiram do `regra_data` e do `avisos`** na migration do L72: os
  parágrafos ficaram colados. Conserto é **dado**, um `update`, não código.
- **A regra 1, que é de toda categoria, ainda dá exemplo de locação:** *«Se o documento diz
  o prazo em meses, devolva meses; não calcule a data de fim»*. Para o IPTU é ruído sobre um
  campo que não existe. Deixei como está de propósito — melhorar prosa dentro de um refactor
  é como se troca uma coisa achando que se troca outra.

## ⚠️ Erros meus nesta sessão

- 🔴 **Chamei `legal_worker_extrair_pegar()` dentro de um `select count(*)`** só para ver o
  tamanho da fila. **Ela é `volatile` e marca a cadeia como «rodando».** Deu zero porque a
  fila estava vazia — conferi depois: as duas cadeias estão `extracao_status = ok` desde
  31/08, nada travado. Mas com item na fila eu teria travado ele sem worker para destravar.
  **Função de fila não se chama para contar.**
- ⚠️ **Fiz o `.bak` do `leitor-extrai.js` e esqueci o do `agenda-leitor.js`**, que também
  editei — e aquela pasta não tem git. Recuperei o original da cópia que estava no meu
  contêiner (md5 `82d0fa9f9f00da483596c5b297e3802b`, conferido) e gravei como
  `agenda-leitor.js.bak-antes-perfil-20260903`. **A regra vale para todo arquivo tocado, não
  para o principal.**

## Pendências

- ⏳ **`fly deploy` do worker** — ato do Gustavo. Até lá o leitor no ar é o de 31/08.
- ⏳ **Decidir o tipo da área do IPTU** antes de ler a primeira Notificação.
- ⏳ **Remedir as impressões digitais do `CLAUDE.md`**: 14 → **15** funções, 22 → **23**
  policies, e os três md5 do §7.
- ⏳ **Os 126 arquivos do Storage** — o `09_baixar_arquivos.sh` está na pasta do backup.
- ⚠️ **O clone em `~/Downloads/m4-repo` está parado no `15c1470a`** e o shell da ponte não
  faz `pull`. As migrations 0024, 0025 e 0026 estão no banco e não no clone.
