---
data: 2026-10-08 02:45 UTC
titulo: O Théo guarda as pendências de cada pessoa e manda recados a outras pessoas com «sim» — 0063 aplicada (só acrescenta); 121 / 1.824 na pasta limpa = 1.782 + 42
estado: NÃO no main — ramo theo-pendencias (c1fb40fb + CLAUDE.md §1 + este registro), empilhado sobre assessor-theo (08f6a75c), sem push no momento da escrita; a 0063 JÁ está no banco
resumo: pendência anotada direto (com hora, sem hora, sem prazo, recorrente) entra no resumo do dia ou no aviso das 9h; recado pelo nome, só o dono, sempre com «sim», agora ou agendado, com o link do Meet; 18 ferramentas; assessor_tarefas e assessor_recados com RLS; constraints 358 = 347 + 11; suíte 121 / 1.824
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «Seria interessante o Théo também guardar lembretes pessoais/profissionais, o que acha? (resolver tal coisa / falar com tal pessoa amanhã)».
- **O que ele decidiu**:
  - **Onde guardar**: no M4. Ele perguntou sobre sincronizar com o Google Tasks, os Lembretes da Apple e outros apps. Minha análise:
    - Google Tasks é viável (mesmo OAuth, escopo `tasks`), mas fica para uma fase 2.
    - Lembretes da Apple não têm acesso de servidor desde o iOS 13 (CloudKit privado, sem API web). Ficam fora.
  - **Como anotar**: direto, sem «sim». A pendência é da própria pessoa e não mexe em nada de ninguém.
  - **Onde a pendência aparece**: «no resumo do dia junto com os compromissos». Ele pediu sinceridade; eu disse que funciona, e acrescentei três regras que ele não contestou:
    - quem não tem resumo do dia recebe às 9h;
    - a atrasada continua aparecendo;
    - no máximo 5 por resumo, com «… e mais N»; a pendência sem data vai no resumo da semana.
  - **Extras escolhidos**: pendência recorrente e **recado para outra(s) pessoa(s)**. O exemplo dele, depois de desistir de grupos: «avise eric e leila que temos reunião tal horário», com o link da reunião.
  - **Recado**: sempre com «sim» (Recomendado), e **só o dono** pede (Recomendado).
- **O que foi feito** (`c1fb40fb`):
  - **`tarefas.ts`** (novo, puro):
    - `prepararTarefa`: hora sem data vira hoje ou amanhã; a recorrente começa hoje e anda; data passada é recusada.
    - Demais funções: `atrasada` (a recorrente nunca atrasa, anda), `pendenciasDoDia`/`DaSemana` e `blocoDePendencias` (máximo 5), `pendenciasEmLinha` (para a variável do template, sem quebra de linha) e `proximaDepoisDeHoje`.
  - **`tempo.ts`**:
    - `proximaOcorrencia`: diária, dias úteis, semanal, e mensal (que cai no último dia do mês quando falta o dia);
    - `descreverRecorrencia`.
  - **Ferramentas** (16 → 18; a lista exata está no teste):
    - `anotar_pendencia`, `listar_pendencias`, `concluir_pendencia` (a recorrente vai para a próxima), `cancelar_pendencia` e `remarcar_pendencia` valem na hora;
    - `propor_recado` só PROPÕE. Acha o destinatário pelo nome inteiro, pelo primeiro nome ou pelo começo do nome. Nome ambíguo («Eric» = Eric Souza e Eric Lima) ou ausente vira erro, para o modelo perguntar;
    - `listar_recados` e `cancelar_recado` (ver o erro 2).
  - **`consultar_agenda`**: mostra ao dono o link da videochamada do evento (`hangoutLink` ou a entrada `video` da `conferenceData`). É de lá que sai o link do recado.
  - **Núcleo**: o recado só sai no ramo do «sim».
    - Recado para agora: vai a cada pessoa. Com a janela de 24 h do destinatário aberta, vai em texto livre; fechada, pelo template `m4_recado`. Se a entrega for parcial, a resposta diz quem não recebeu.
    - Recado agendado: grava em `assessor_recados`.
    - Pendência de outro número é como se não existisse: a porta filtra pelo telefone de quem fala.
  - **Rotinas** (cron de 5 min):
    1. A recorrente cujo dia passou anda, antes de tudo, para o resumo já mostrar a data nova.
    2. Pendência com hora: aviso na hora, com janela de 1 h.
    3. Das 9h às 9h59: um aviso para quem NÃO recebe o resumo do dia hoje, com as pendências sem hora e as atrasadas.
    4. Recados devidos: um por destinatário, com chave própria em `assessor_avisos`. O número desativado vira `numero_inativo`.
    5. Resumos: dia, noite e semana trazem o bloco «Pendências». No template, entra « · Pendências: …» na mesma linha.
  - **Instruções do modelo**:
    - pendência é algo a FAZER; compromisso OCUPA horário; na dúvida, pergunte;
    - recado: só o dono e só com «sim»; escreva como o destinatário vai ler; pegue o link pelo `consultar_agenda`; nunca diga «enviado».
  - **Painel** (M4 → Conta → Théo): contadores «Pendências abertas» e «Recados agendados», o template `m4_recado` para copiar e o texto de cabeçalho atualizado.
  - **0063** (`20261008023703`):
    - cria `assessor_tarefas` e `assessor_recados`: RLS ligado, `public, anon, authenticated` revogados, `service_role` escreve, admin aprovado lê;
    - os CHECK `assessor_pendencias_acao_check` (+ `recado`) e `assessor_avisos_tipo_check` (+ `tarefa`, `recado`) foram trocados; os nomes foram conferidos no banco antes;
    - **só acrescenta**: a pergunta do `banco.md` §4.3 («o código no ar lê o que ela tira?») não se aplica. Antes de aplicar, conferi o livro do Supabase (`supabase_migrations.schema_migrations`): a última era a 0062, ou seja, nenhuma outra conversa tinha aplicado nada depois. O `_journal.json` ganhou a entrada da 0063 neste ramo, e o livro do drizzle continua parado em 31, como antes.
- **Erros meus, pegos na revisão do diff inteiro antes do commit**:
  1. **Recado agendado atrasado sairia horas depois.** Se o cron ficasse fora, «a reunião é às 15h» chegaria às 20h. Agora, passada 1 h da hora marcada, o recado NÃO sai: fica `falhou`, com o motivo dito, e a recorrente anda. A régua é a mesma janela dos lembretes. Teste novo.
  2. **Não havia como cancelar um recado agendado.** «Toda segunda avise a equipe» sairia para sempre: nem ferramenta nem tela. Acrescentei `listar_recados` e `cancelar_recado`:
     - só o dono;
     - cancelar vale na hora, sem «sim», porque só deixa de enviar;
     - cancelar = `estado = 'cancelado'`, nada se apaga;
     - o adaptador filtra por `de_telefone`;
     - `avancarRecado` só mexe em linha `agendado`: o recado cancelado no meio do envio continua cancelado.
  3. **«Recado do X» supunha gênero.** Virou «*Recado de X:*». Quando quem pediu foi desativado, sai «Recado de M4 Gestão Fitness».
- **O que NÃO está certo e fica dito**:
  - O comentário da 0063 diz que o recado «agora» fica em `assessor_avisos`. **Não fica.** Ele fica em `assessor_mensagens`, como saída no telefone de quem recebe, e na própria proposta confirmada em `assessor_pendencias`. Não editei o arquivo porque a migration já está aplicada com esse texto. Ficam registrados aqui o texto certo e o motivo.
  - **Mensal deriva**: a tabela guarda só a PRÓXIMA ocorrência, não o dia âncora. «Todo dia 31» cai em 28/02 e daí em diante fica no dia 28. Vale para pendências e recados. O conserto é uma coluna `dia_ancora` numa migration futura.
  - O resumo da semana mostra as pendências da semana e as sem prazo, mas não as atrasadas de antes da segunda; essas aparecem no resumo do dia e no aviso das 9h.
- **Régua**:
  - **Pasta limpa do `c1fb40fb`: 121 / 121 arquivos, 1.824 testes; `tsc` 0.**
  - **Pasta limpa da base `08f6a75c`: 120 / 1.782**. No assessor: **9 / 158 → 10 / 200**. São +1 arquivo (`tarefas.test.ts`) e +42 testes, todos no assessor. A conta fecha.
  - **Mutação**: tirei a regra «quem tem resumo do dia não recebe o aviso das 9h» e 1 teste quebrou, o dela. Restaurado. A trava do «sim» já tinha sido mutada antes, e os testes de recado também dependem dela.
  - **Worktree**: build ok; nada de servidor no pacote do navegador. Procurei `assessor_tarefas`, `assessor_recados`, `propor_recado`, `cancelar_recado`, `SUPABASE_SERVICE_ROLE_KEY` e `api.anthropic` em `.vercel/output/static`: zero. Só o nome `m4_recado` aparece no chunk da `/conta`. `routeTree` com 0 `tela-teste` e sem alteração.
  - **Porteira**: 0 bloqueio.
  - **Banco, depois da 0063**:
    - as duas tabelas têm RLS; `anon` não tem nada; `authenticated` só tem SELECT, pela policy de admin;
    - constraints **358 · 9fe16e58…** = 347 + 11 (6 de tarefas, 5 de recados). **Sem `assessor_*`, 317 · 5830b8d1…, idêntico**;
    - inalterados: concessões 65 · 121 · 145, policies `legal_*` 26 · 4bf5a953…, gatilhos 34 · 3bfc6d76… e livro do drizzle 31;
    - livro do Supabase: 37 · `20261008023703`;
    - tabelas 99 · 123.692 linhas · 7b52a541…;
    - todos esses números foram trocados em `scripts/impressoes_digitais.sql`.
  - **A linha a mais**: um estado em `assessor_oauth_estados`, ou seja, alguém clicou «conectar Google» na tela entre 21h e agora. Li só a contagem, não o conteúdo.
- **Não medido**: o comportamento do modelo de verdade (pendência × compromisso, nome ambíguo, link do Meet). Sem `ANTHROPIC_API_KEY`, a primeira conversa é o teste.
- **O que falta, do Gustavo** (além da lista dos registros anteriores):
  - criar o template **`m4_recado`** (Utilidade, pt_BR, {{1}} quem pediu, {{2}} o recado numa linha). Sugestão de corpo: «Recado de {{1}}: {{2}}». Sem ele, o recado só chega a quem escreveu ao Théo nas últimas 24 h; os outros ficam `falhou`, e a resposta ao dono diz quem não recebeu;
  - cadastrar os destinatários (Eric, Leila…) em M4 → Conta → Théo. Recado só vai para número cadastrado e ativo;
  - o merge: primeiro o PR do `assessor-theo`, depois o do `theo-pendencias`, que está empilhado sobre ele.
- **Reversibilidade**:
  - Código: porta. Reverter o PR tira as ferramentas, e nada é enviado sem «sim».
  - 0063: porta enquanto ninguém usar. `drop table` nas duas tabelas e os CHECK de volta; depois de gravar 'recado' ou 'tarefa', a volta exigiria apagar dado, o que o §9 proíbe, e vira alçapão.
  - Recado enviado: alçapão (mensagem entregue não volta). Por isso, sempre o «sim».
- **Índice**: outubro ainda não tem subíndice (`M4/indice/` vai até `registros-2026-09.md`). Os registros de 06/10 a 08/10 esperam a consolidação.
