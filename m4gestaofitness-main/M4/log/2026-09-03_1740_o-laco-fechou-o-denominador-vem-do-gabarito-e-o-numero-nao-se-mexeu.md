---
data: 2026-09-03 17:40 UTC
titulo: O laço fechou — o denominador vem do gabarito, e o número não se mexeu
estado: NO AR EM PREVIEW (commit 63ff961b), falta publicar
---

## ⭐ O primeiro código escrito por mim, mesclado e no ar

- **Commit `63ff961b`**, mesclado em fast-forward sobre `54b81e11` e empurrado para o GitHub.
- **A sincronia de duas vias levou sozinha:** o `latest_commit_sha` do Lovable virou `63ff961b`
  cerca de dois minutos depois do push. **O laço fechou: eu escrevi → o Gustavo empurrou → o Lovable
  pegou e reconstruiu.**
- **Três arquivos, +200 −12:** `contagem.ts` (novo, regra pura), `__tests__/contagem.test.ts` (novo,
  8 testes) e `contratos.functions.ts`.

## A mudança

- **`conferiveis` contava as linhas que o leitor produziu em `legal_campos`.** Um leitor que
  devolvesse menos **encolhia o denominador**, e a ausência sumia da conta em vez de aparecer — o
  mesmo «não sei» virando «não há» que o módulo caça em toda tela, dentro da própria contagem.
- **Passa a sair de `legal_gabaritos`.** Campo previsto que não voltou conta como pendência.
- **Nenhuma consulta a mais:** o gabarito entrou no `Promise.all` que já existia.

**Três decisões, agora com teste que as prende:**

1. **As faixas não passam pelo gabarito** — quantos degraus um contrato tem é do contrato, não da
   categoria.
2. **Categoria sem gabarito volta a contar o que a leitura produziu.** A franquia tem zero linhas
   hoje; se o gabarito mandasse, uma cadeia dela apareceria como «0 conferíveis».
3. **Campo lido fora do gabarito não entra na conta**, com `Math.max(0, …)` de guarda para o caso de
   o gabarito encolher depois da leitura.

## ⭐ A conferência, e o que ela prova (e o que não prova)

- **Preview, nível 1:** `PARA CONFERIR 13 de 23 campos e degraus`, `RDP · 13 POR CONFERIR`.
- **Nível 3:** `ACADEMIA 11 POR CONFERIR` e `ESTACIONAMENTO 2 POR CONFERIR`.
- ⭐ **São exatamente os números que eu calculei do banco ANTES de escrever a primeira linha**
  (`(8−1)+4 = 11`, `(8−6)+0 = 2`, conferíveis 12 e 11).
- ⚠️ **Limite honesto da verificação:** como o gabarito da locação tem 8 campos e as duas cadeias
  produziram exatamente esses 8, **as duas fórmulas dão o mesmo resultado hoje** — a tela sozinha não
  distingue código velho de código novo. **O que sustenta a afirmação é o conjunto:** o
  `latest_commit_sha` bate, a tela não regrediu, e os 8 testes prendem a fórmula. **A prova de verdade
  chega com o primeiro IPTU**, quando o gabarito prevê 11 e o que o leitor não devolver vira
  pendência visível.

## ⚠️ Erro meu — «806 passaram» não provava nada sobre a mudança

- A primeira rodada deu **806 testes verdes** e eu quase deixei isso valer como validação. Fui
  conferir: **nenhum dos 74 arquivos tocava `listContratos`, `conferiveis` ou a conta nova.**
- ⭐ **806 provava que eu não quebrei o resto — não que a minha lógica estivesse certa.** Deixar
  passar seria exatamente o tipo de conforto falso que este projeto persegue.
- **A correção:** extrair a regra para `contagem.ts`, pura e sem rede, e escrever 8 testes — entre
  eles os dois casos reais com os números medidos, o caso que é o ponto da mudança (leitor devolve 2
  de 8 e confere os 2: antes `0 de 2`, agora `6 de 8`), a franquia sem gabarito, e o gabarito que
  encolheu. **Suíte final: 75 arquivos, 814 testes.**
- ⭐ **A lição de método:** quando eu escrevo o código, o conferente independente que eu perco tem de
  voltar como teste. Não é ritual — é a única coisa que sobra no lugar dele.

## O fluxo, agora provado de ponta a ponta

| passo | quem | como foi |
|---|---|---|
| escrever | **eu**, no clone | 3 arquivos |
| `tsc --noEmit` | **eu** | pegou o `types.ts` velho **antes** de o Gustavo ver — e eu recusei mascarar com cast |
| `bun run test` | **o Gustavo** | 75 arquivos, 814 testes |
| merge + push | **o Gustavo** | fast-forward |
| sincronia → Lovable | automática | `latest_commit_sha` = `63ff961b` |
| conferir a tela | **eu** | `13 de 23`, `11`, `2` |

## Pendências ao fim

- ⏳ **NÃO publicado.** Está em preview; produção continua na build anterior.
- ⏳ **O prompt do leitor na Fly montar a partir do `legal_worker_gabarito`** — é o próximo elo real,
  e o único passo fora do Lovable.
- ⏳ **L68** — as palavras do balão; o cartão de IPTU ainda diz «Sem contrato no M4 Legal».
- ⏳ **Cadastrar o IPTU de Taipas**; ⚠️ **divergência da RDP** (cadastro dia 20, Notificação 22/02/2026).
- ⚠️ **`package-lock.json` é fóssil** (26/06) e quebrou o `npm ci` — devia sair do repositório.
- ⏳ As ~22 funções `SECURITY DEFINER` que escrevem e que eu não li.
- ⚠️ **Convenção de branch:** funcionou (`claude/<assunto>` → merge pelo Gustavo), mas a outra
  conversa continua commitando direto no `main`.
