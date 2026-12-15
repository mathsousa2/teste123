---
data: 2026-10-08 04:02 UTC
titulo: As anotações do Gemini no ar em e172ca59 (#54) — árvore idêntica à medida (122 / 1.855); o chunk novo levou ~1 min; seção do Théo lida duas vezes em produção
estado: NO AR em e172ca59 (main); o Théo segue inerte até a configuração (8 variáveis, 3 APIs no Google Cloud, consentimento «Interna», 4 templates)
resumo: main e172ca59 com a árvore de 2daf7651 (8c17a09e…); chunk da /conta trocou de conta-Cqmt7987 para conta-BnGnteqd na 3ª consulta (~1 min); tela: seção ok, sem erro, 0 pendências, 0 recados, template m4_notas_reuniao e subtítulo novo presentes; x-vercel-id gru1
area: integracao
tipo: registro
---

- **O merge do #54**: o Gustavo fez o merge do `theo-notas-gemini`. O `main` está em **`e172ca59`**, e `git rev-parse` dá a mesma árvore de `2daf7651` (**`8c17a09e…`**), medida limpa em **122 / 1.855**.
- **Conferido cedo demais, e não tomei como resultado**: logo depois do merge, o chunk servido ainda era o antigo (`conta-Cqmt7987.js`, sem o template novo). É o §6, «a Vercel constrói em ~1 min».
  - Deixei uma consulta a cada 20 s. Na **3ª tentativa** veio `conta-BnGnteqd.js`, com `m4_notas_reuniao`.
- **A tela, pela ponte do Chrome, lida duas vezes com o mesmo resultado** (aba nova em `/conta?secao=assessor`):
  - a seção do Théo aparece, sem «Não consegui carregar»;
  - pendências **0**, recados **0**;
  - o valor `m4_notas_reuniao` está lá, e o subtítulo da Agenda do Google traz «nada além disso do Drive»;
  - o `x-vercel-id` do `fetch` da página é `gru1`.
  - O rótulo «Template das anotações do Gemini» deu `false` nas duas leituras porque o rótulo tem `uppercase` no CSS e o `innerText` o devolve em maiúsculas (a mesma armadilha de 03:07, gravada na memória). Sem diferenciar maiúsculas: `true`, com o valor ao lado.
  - ⚠️ A primeira chamada da ponte rodou na aba da frente (`/configuracoes`), não na que eu abri. Daqui em diante, `tab_id` explícito sempre.
- **Rotas**: webhook GET sem token **403** e cron sem segredo **401**, como devem com o Théo inerte.
- **Cuidado de git registrado**: o ramo `theo-registros` nasceu de `origin/main` **acompanhando o `main`**. Um `git push` sem destino publicaria. Tirei o vínculo (`--unset-upstream`) antes de qualquer commit; o push vai com destino explícito.
- **A pergunta do custo** (respondida na conversa, sem mudança de código): a verificação a cada 5 min não gasta quase nada.
  - O cron já rodava a cada 5 min.
  - As APIs do Meet e do Drive não cobram por chamada, só têm limite de quantidade.
  - A verificação não chama o Claude nem a OpenAI: ler o documento é código simples, sem IA.
  - O custo de verdade está por mensagem (Claude, transcrição, template fora da janela) e cresce com o uso, não com o relógio nem com o tamanho da equipe.
  - Trocar a verificação por aviso do Google (Pub/Sub) não compensa.
  - Os números da tabela da Vercel e da Meta não foram conferidos nesta conversa.
- **Reversibilidade**: porta. Reverter o #54 tira a rotina. A 0065 fica, e é inofensiva.
