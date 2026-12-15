---
data: 2026-09-03 19:55 UTC
titulo: O arame de tropeço disparou — em mim. L74 conferido, worker pronto para o deploy
estado: L74 NO BANCO E CONFERIDO · worker escrito no Mac, falta o fly deploy
---

## L74 — passou inteiro, e o único item que «falhou» era erro meu

Migration aplicada de índice **28** no `__drizzle_migrations`: o arquivo `0027`.

| aceite | esperado | medido |
|---|---|---|
| CHECK do `tipo` | seis valores, com `decimal` | ✅ `texto, numero, data, moeda, percentual, decimal` |
| tipos no gabarito | `data 2 · decimal 2 · moeda 2 · numero 3 · texto 10` | ✅ e o `decimal` é **exatamente** `iptu.area_construida` e `iptu.area_terreno` |
| md5 do texto | `12f6c5a31c139104a25b43cdac12f209` | ✅ inalterado |
| md5 da faixa | `f9296bf44738fc88fbe05ce619cbbe0a` | ✅ inalterado |
| md5 dos tipos | **diferente** de `67035f55…` | ✅ `7c84a4e787f79d903cbd9a90bb95f6e0` |
| funções · anon · policies | `15 · 0 · 23` | ✅ |
| dados | `16 · 7 · 3 · 2` | ✅ |
| `legal_worker_gabarito('iptu')` | 11 linhas, áreas `decimal`, faixa nula | ✅ |
| **md5 das 15 funções** | **`5a82b3d8…`** | 🔴 **veio `992c8ce95705af9be459e74250d64f07`** |

## 🔴 O erro meu, e ele é de método

- Escrevi no aceite do L74 que o md5 das 15 funções `legal_worker_*` tinha de ser
  **`5a82b3d8fcb17ad2f5e29f43eb553268`**. **Esse valor foi medido ANTES do L73**, quando a
  `legal_worker_gabarito` ainda devolvia 6 colunas. O L73 mudou a assinatura dela para 8 —
  de propósito, e eu mesmo escrevi a migration. **O md5 tinha de mudar.**
- ⭐ **A prova de que nada foi tocado indevidamente veio do outro lado:** o md5 das **14
  funções sem a gabarito** continua **`eab11d8a48d8757c8fcc19cd76e2bee2`**, byte a byte, e
  a definição da `gabarito` é exatamente a que o L73 criou, com a ACL
  `postgres | service_role | worker_banco` intacta. **O L74 não encostou em função nenhuma.**
- 🔴 **A lição: impressão digital carregada por cima de uma mudança intencional não é arame
  de tropeço, é armadilha para quem passa depois.** O `CLAUDE.md` §7 já mandava remedir
  quando uma função muda de propósito. Eu não segui a minha própria regra, no mesmo dia em
  que a escrevi.
- ⚠️ **Foi o terceiro erro meu hoje da mesma família:** afirmar a partir da forma da
  situação em vez do estado medido naquele instante.

## O `decimal` e o `percentual`, no código

🔴 **O buraco que isto fechou:** `area_construida` e `area_terreno` eram `tipo: numero`, e
`numero` cai em `inteiro()`, que faz `match(/\d+/)` — a primeira corrida de dígitos.
**`"1.234,50 m²"` virava `1`.** E não falha alto: grava 1, a tela mostra «1 m²», e a
leitura parece certa. ⚠️ Latente, nunca esteve no ar: nenhum IPTU foi lido.

- **`decimalBR`** nasceu em vez de reusar `numeroBR`: a alternativa do `numeroBR` exige
  **dois** decimais (`,\d{2}`), porque nasceu para dinheiro. Em `"1.234,5"` ela não casa, a
  segunda alternativa pega `"1.234"` e o resultado é **1234** — perde o meio metro calado.
  A expressão nova é `/-?\d+(?:\.\d{3})*(?:,\d+)?/`.
- **`naFaixa`** aplica `min_num`/`max_num` aos tipos que não passam por `inteiro`.
- ⭐ **`percentual` também ganhou caso.** Ele **já era permitido pelo CHECK da tabela e não
  tinha tratamento**: caía no `default` e gravava `num: null`, calado. Ninguém usa ainda —
  buraco fechado antes de abrir. Grava o que está impresso: `"5,5%"` → **5.5**, não 0,055.
  Converter escala é decisão de quem usa, não do leitor.

**Medido, caso a caso:**

```
decimal     "1.234,50 m²" -> 1234.5      "800 m²" -> 800      "1.234,5" -> 1234.5
percentual  "5,5%" -> 5.5                "IGP-M 10%" -> 10
decimal com faixa 0..1000   "50" -> 50   "5000" -> null
numero  com faixa 1..600    "600" -> 600 "601" -> null   (intacto de propósito)
```

⭐ **E as 19 conversões da locação continuam idênticas** — rodei o comparador contra o
`.bak` de novo depois de acrescentar os dois casos.

## CLAUDE.md §7 remedido — commit `9ce4b510`, na branch `claude/claude-md`

- policies `legal%` → **23** · `c3cfb4422bf0c14078214d8d9ab68964`
- funções `legal_worker_*` → **15** · `992c8ce95705af9be459e74250d64f07`
- ⭐ **novo:** as mesmas **sem a gabarito** → **14** · `eab11d8a48d8757c8fcc19cd76e2bee2`
- 🔴 alcançáveis por `anon` → **0**, sempre
- ⭐ **novo:** o gabarito em **três eixos separados**, 19 linhas —
  texto `12f6c5a31c139104a25b43cdac12f209` ·
  faixa `f9296bf44738fc88fbe05ce619cbbe0a` ·
  tipos `7c84a4e787f79d903cbd9a90bb95f6e0`

**Por que separados:** o worker lê os três, e uma migration que mexe num costuma **não**
dever mexer nos outros. Num md5 só, não se sabe qual moveu. E o md5 das 14 sem a gabarito
responde a pergunta que interessa quando se está mexendo NA gabarito — «o que eu não ia
tocar continua intacto?».

⚠️ **Conferi seção por seção**, não md5 do arquivo inteiro: §1–§6 e §8–§10 saíram idênticos,
só o §7 mudou. É a regra do próprio §7.

## Detalhe operacional

- ⚠️ O `git status` do shell da ponte deixou um `.git/index.lock` que ele não conseguia
  apagar, e isso travaria qualquer git no repositório — inclusive o do Gustavo. Pedi
  permissão de exclusão para `~/Downloads/m4-repo`, removi o lock, e o repositório está
  limpo.

## Pendências

- ⏳ **`fly deploy` do worker** — é o único passo que falta para a corrente L69→L74 estar no
  ar, e é ato do Gustavo. O banco já está pronto; o worker no Mac já está escrito.
- ⏳ **Publicar** o `63ff961b` (o denominador do «X de Y») — está em preview.
- ⏳ **Fundir a branch `claude/claude-md`** (agora em `9ce4b510`).
- ⏳ **As 4 perguntas ao Lovable**, com a 1 reformulada: **«dá para apontar o build para um
  Supabase da minha conta?»**, que é pergunta diferente de «transferir a posse».
- ⚠️ **O clone continua parado** em relação ao `main`: as migrations 0024–0027 estão no
  banco e não no clone, e o shell da ponte não faz `pull`.
