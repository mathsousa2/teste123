---
data: 2026-09-11
titulo: A era Lovable no cofre — a conversa inteira, os prompts e o livro de builds
estado: extraído em 11/09/2026 01h09 UTC do projeto Lovable 1c2e762b; 1.875 mensagens de 26/06 a 08/09; redigido antes de entrar
tipo: leia-me
---

# A era Lovable — 26/06 → 08/09/2026

> O M4 nasceu no Lovable em **26/06/2026** e saiu dele em **08/09/2026** (§0 do `CLAUDE.md`). Esta pasta
> é **a conversa inteira com o Lovable**, mensagem por mensagem, texto literal — mais os 938 prompts
> do Gustavo isolados e o livro de builds. Antes de 11/09 isso existia em **um lugar só**: uma pasta do
> `Downloads` deste Mac, sem git. Agora está no cofre, e o cofre está no repositório privado.

## O que tem aqui

| pasta / arquivo | o que é | tamanho |
|---|---|---|
| `conversa/lovable_AAAA-MM-DD.md` | **55 arquivos, um por dia UTC** — as 1.875 mensagens (938 do Gustavo, 937 do Lovable), na ordem, com o cabeçalho original `## [instante] USUÁRIO/ASSISTENTE · id` | 23,3 MB |
| `prompts/prompts_AAAA-MM.md` | **4 arquivos, um por mês** — só o que o Gustavo escreveu: [[prompts_2026-06\|2026-06]] (152) · [[prompts_2026-07\|2026-07]] (384) · [[prompts_2026-08\|2026-08]] (301) · [[prompts_2026-09\|2026-09]] (101) | 3,2 MB |
| `lovable_mensagens_index.tsv` | 1.875 linhas: instante · id · papel · caracteres · primeiros 100 caracteres. **É o índice para achar uma mensagem**: ache aqui, abra o dia, procure o id | 296 KB |
| `lovable_edits.tsv` | **1.008 builds/commits** que o Lovable registrou, de 26/06 01h50 a **11/09 03h25**: instante · id · SHA · estado · mensagem | 306 KB |

O maior dia é **11/08** (143 mensagens, 2,6 MB); o menor tem 2. Cada arquivo de dia liga ao anterior e ao
seguinte; a Base `registros.base` **não** os lista (ela filtra `log/`).

### Os dias

| dia | mensagens | do Gustavo | KB |
|---|---|---|---|
| [[lovable_2026-06-26\|26/06]] | 22 | 11 | 196 |
| [[lovable_2026-06-28\|28/06]] | 60 | 30 | 420 |
| [[lovable_2026-06-29\|29/06]] | 110 | 55 | 827 |
| [[lovable_2026-06-30\|30/06]] | 112 | 56 | 783 |
| [[lovable_2026-07-01\|01/07]] | 6 | 3 | 61 |
| [[lovable_2026-07-02\|02/07]] | 56 | 28 | 361 |
| [[lovable_2026-07-03\|03/07]] | 78 | 39 | 458 |
| [[lovable_2026-07-06\|06/07]] | 42 | 21 | 402 |
| [[lovable_2026-07-07\|07/07]] | 8 | 4 | 57 |
| [[lovable_2026-07-10\|10/07]] | 28 | 14 | 282 |
| [[lovable_2026-07-11\|11/07]] | 36 | 18 | 505 |
| [[lovable_2026-07-12\|12/07]] | 22 | 11 | 376 |
| [[lovable_2026-07-13\|13/07]] | 72 | 36 | 1.339 |
| [[lovable_2026-07-14\|14/07]] | 68 | 34 | 622 |
| [[lovable_2026-07-15\|15/07]] | 94 | 47 | 1.031 |
| [[lovable_2026-07-16\|16/07]] | 18 | 9 | 188 |
| [[lovable_2026-07-20\|20/07]] | 18 | 9 | 271 |
| [[lovable_2026-07-21\|21/07]] | 22 | 11 | 231 |
| [[lovable_2026-07-22\|22/07]] | 40 | 20 | 292 |
| [[lovable_2026-07-23\|23/07]] | 10 | 5 | 38 |
| [[lovable_2026-07-24\|24/07]] | 34 | 17 | 339 |
| [[lovable_2026-07-25\|25/07]] | 22 | 11 | 288 |
| [[lovable_2026-07-27\|27/07]] | 54 | 27 | 440 |
| [[lovable_2026-07-28\|28/07]] | 18 | 9 | 116 |
| [[lovable_2026-07-29\|29/07]] | 8 | 4 | 45 |
| [[lovable_2026-07-30\|30/07]] | 14 | 7 | 65 |
| [[lovable_2026-08-03\|03/08]] | 2 | 1 | 11 |
| [[lovable_2026-08-04\|04/08]] | 56 | 28 | 817 |
| [[lovable_2026-08-05\|05/08]] | 38 | 19 | 375 |
| [[lovable_2026-08-07\|07/08]] | 6 | 3 | 35 |
| [[lovable_2026-08-10\|10/08]] | 21 | 11 | 356 |
| [[lovable_2026-08-11\|11/08]] | 143 | 71 | 2.587 |
| [[lovable_2026-08-12\|12/08]] | 52 | 26 | 851 |
| [[lovable_2026-08-16\|16/08]] | 14 | 7 | 272 |
| [[lovable_2026-08-17\|17/08]] | 52 | 26 | 1.070 |
| [[lovable_2026-08-18\|18/08]] | 4 | 2 | 23 |
| [[lovable_2026-08-19\|19/08]] | 26 | 13 | 269 |
| [[lovable_2026-08-20\|20/08]] | 20 | 10 | 356 |
| [[lovable_2026-08-21\|21/08]] | 18 | 9 | 639 |
| [[lovable_2026-08-23\|23/08]] | 10 | 5 | 653 |
| [[lovable_2026-08-24\|24/08]] | 46 | 23 | 1.162 |
| [[lovable_2026-08-25\|25/08]] | 18 | 9 | 525 |
| [[lovable_2026-08-26\|26/08]] | 26 | 13 | 428 |
| [[lovable_2026-08-27\|27/08]] | 18 | 9 | 365 |
| [[lovable_2026-08-28\|28/08]] | 6 | 3 | 83 |
| [[lovable_2026-08-29\|29/08]] | 2 | 1 | 34 |
| [[lovable_2026-08-31\|31/08]] | 24 | 12 | 306 |
| [[lovable_2026-09-01\|01/09]] | 95 | 48 | 1.304 |
| [[lovable_2026-09-02\|02/09]] | 10 | 5 | 153 |
| [[lovable_2026-09-03\|03/09]] | 24 | 12 | 235 |
| [[lovable_2026-09-04\|04/09]] | 36 | 18 | 501 |
| [[lovable_2026-09-05\|05/09]] | 16 | 8 | 184 |
| [[lovable_2026-09-06\|06/09]] | 14 | 7 | 33 |
| [[lovable_2026-09-07\|07/09]] | 2 | 1 | 11 |
| [[lovable_2026-09-08\|08/09]] | 4 | 2 | 58 |

## De onde veio, e o que ficou de fora

- **Fonte:** `~/Downloads/M4_Documentos_2026-09-05_v16/M4_Lovable_Historico/`, exportada do projeto Lovable
  `1c2e762b-63f1-4805-8381-182789c1c1cb` em **11/09/2026 01h09 UTC** por outra sessão. Os quatro arquivos
  soltos são **byte a byte iguais** aos de dentro de `lovable_historico_2026-09-11.zip` (md5 conferido).
  Há um zip anterior, de 05/09 (1.855 mensagens, 872 builds); o de 11/09 tem **20 mensagens e 136 builds a mais**
  — os dias 05→08/09, que o primeiro não alcançou.
- **Ficaram no Downloads, fora do git:** os dois `.zip` (7,1 e 7,2 MB). Não são diffáveis e carregam o texto
  **sem redação**. O cofre é a cópia redigida; o zip é o original.
- ⭐ **Prova de integridade:** os 55 + 4 arquivos daqui, recompostos na ordem e sem os cabeçalhos que eu
  acrescentei, são **byte a byte iguais** ao original redigido. Nada foi resumido, cortado ou reescrito.

## O que foi redigido antes de entrar — e por quê

A varredura (as mesmas réguas do resto do cofre: CPF, CNPJ, e-mail, JWT, `service_role`, `sb_secret`, URL de
Postgres com senha, agência/conta, bcrypt, telefone, `senha =`) achou, e a redação trocou por marcador:

| o quê | quantos | virou |
|---|---|---|
| e-mail de terceiro (6 endereços distintos — funcionários convidados para o Care/Finance, webmail pessoal e dois domínios corporativos) | 27 na conversa, 13 nos prompts | `[e-mail redigido]` |
| JWT — a chave `anon` do banco do Lovable `umwcyhvhtukgknhrvvee` (`rol: anon`, pública por desenho, mas de um banco que não é mais nosso) | 1 | `[jwt redigido]` |
| token de magic-link em URL `auth/v1/verify?token=…` (consumido na hora, colado de e-mail) | 3 + 1 | `token=[redigido]` |

**Ficou:** `@m4gestaofitness.com.br` (3 endereços de sistema: care, finance, legal), `@exemplo.com`, os CNPJs
(pessoa jurídica), o número de WhatsApp comercial da Meta. **Zero** CPF, **zero** bcrypt, **zero** URL com
senha, **zero** `sb_secret`, e nenhuma senha literal — os 282 «senha» dos prompts são prosa de tela de login.
As 207 ocorrências de `service_role` são nomes de variável em código.

## 🔴 O achado que o livro de builds carrega

**O Lovable continua ligado ao GitHub.** Das 1.008 linhas do `lovable_edits.tsv`, **97 são posteriores à última
mensagem** (08/09 13h20) — vão até **11/09 03h25**, e a última é `2d317382`, o merge do PR #2. Todas as 97 têm
SHA que existe no clone: é o Lovable **espelhando cada commit** que chega ao repositório, três dias depois de
«sair do projeto».

- Hoje isso é só espelho (GitHub → Lovable). O risco é o sentido contrário: **qualquer edição feita dentro do
  Lovable empurra para o `main` — e push no `main` É publicar** (§0).
- ⭐ Decisão do Gustavo, não minha: desligar a integração no Lovable (Settings → GitHub) ou manter como espelho.
  **Reversível** — desligar não apaga o projeto nem o histórico; religa-se depois.
- A única linha cujo SHA **não** existe no clone é `3aa0b099` (08/09 13h04, «Apliquou migrations 0033 e 0034»):
  o commit do Lovable que a ferramenta de migration reescreveu — o caso do §4.3.

## Como usar no Obsidian

1. Sabe a data? Abra `conversa/lovable_AAAA-MM-DD.md` e use ← → para andar pelos dias.
2. Sabe uma palavra? Busca do cofre. Os arquivos são grandes; a busca acha, o editor demora a abrir o de 11/08.
3. Quer uma mensagem específica? `lovable_mensagens_index.tsv` → id → abra o dia → procure o id.
4. Quer saber o que **eu** pedi, sem a resposta? `prompts/`.

⚠️ O texto é literal, e 58 vezes o código dentro dele tem `[[` (arrays JSON). O Obsidian pode mostrar isso como
«link não resolvido» — não é link, é código, e ficou como estava de propósito: a prova de integridade vale mais
que a limpeza do grafo.
