---
data: 2026-10-08 03:54 UTC
titulo: O Théo lê sozinho as anotações do Gemini de cada reunião do Meet e manda os próximos passos ao dono — permissões estreitas (meetings.space.readonly + drive.meet.readonly); #53 no ar; 0065 aplicada; 122 / 1.855 = 1.845 + 10
estado: NÃO no main — ramo theo-notas-gemini (e8b43738 + CLAUDE.md + este registro), saído do main em 16e7a2d4 (#53 no ar); a 0065 JÁ está no banco
resumo: cron → conferenceRecords das últimas 6 h → smartNotes FILE_GENERATED → documento exportado como texto (Drive) → seção de próximos passos (pt/en) → mensagem aos donos com a pergunta; sem a seção, o link e «cole aqui»; uma vez por anotação (avisos tipo 'notas'); template m4_notas_reuniao; a objeção da permissão ampla caiu (drive.meet.readonly só vê arquivos do Meet)
area: integracao
tipo: registro
---

- **#53 no ar**: o Gustavo fez o merge do `theo-combinados`. O `main` está em `16e7a2d4`, com a mesma árvore de `92d326ff` (`5cc1dba9…`), medida limpa em 121 / 1.845.
  - Produção: `x-vercel-id` `gru1`;
  - as rotas do Théo recusam sem credencial, como devem enquanto ele está inerte: webhook GET 403, cron 401.
- **A decisão (08/10)**: «1/2 válidos». As duas formas que propus para usar o Gemini do Meet valem:
  1. colar as anotações no WhatsApp. Já funcionava pela regra do combinado da reunião (`7c50be47`); a instrução agora cita o caso explicitamente;
  2. **o Théo ler sozinho**: é o que este commit faz.
- **A objeção que eu tinha caiu, medida na documentação do Google**:
  - eu havia dito que ler o documento pediria leitura do Drive inteiro. **Não pede**: existe `drive.meet.readonly` (jul/2024), que só alcança os arquivos criados ou editados pelo Meet ([Workspace Updates](https://workspaceupdates.googleblog.com/2024/07/access-google-meet-artificats-with-new-drive-api-oauth-scope.html));
  - ele é classificado como **restrito**. As reuniões vêm por `meetings.space.readonly` (sensível) ([autorização da API do Meet](https://developers.google.com/workspace/meet/api/guides/authenticate-authorize));
  - `smartNotes.list`: `GET https://meet.googleapis.com/v2/{conferenceRecords/*}/smartNotes`; `state` = `FILE_GENERATED` quando o arquivo existe; `docsDestination.document` / `exportUri` ([SmartNote](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.smartNotes), [DocsDestination](https://developers.google.com/workspace/meet/api/reference/rest/v2/DocsDestination), [list](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.smartNotes/list)). O registro da reunião some 30 dias depois do fim.
- **O que foi feito** (`e8b43738`):
  - **Escopos**: `ESCOPOS` ganha os dois. São opcionais: a troca do código só exige o de eventos, e sem os novos o Google devolve 403, que o adaptador trata como «sem permissão» (`null`), sem erro.
  - **`notas.ts`** (puro):
    - `proximosPassos`: acha «Next steps», «Suggested next steps», «Próximas etapas (sugeridas)», «Próximos passos (sugeridos)» ou «Itens de ação»;
    - tira os marcadores (`*`, `•`, `●`, `-`, `1.`, `[ ]`);
    - para no próximo título conhecido ou no rodapé do Gemini; no máximo 15 passos de 300 caracteres;
    - `null` quando a seção não existe;
    - também: `tituloDaNota` (o nome da reunião, tirado do nome do documento), `mensagemDaNota` e `passosEmLinha` (até 700 caracteres, para o template).
  - **`google.server.ts`**:
    - `notasProntas(desde)`: lista `conferenceRecords` com `end_time>="…"` e, para cada um, os `smartNotes` prontos;
    - `textoDaNota(documento)`: pega o nome pelo Drive (`fields=name`) e o texto por `files.export` em `text/plain`.
  - **Rotina** (cron, por último: depende de duas APIs a mais e não pode atrasar o resto):
    - só para os **donos** (a agenda e o Drive são da conta deles), com janela de 6 h;
    - cada anotação vai **uma vez** a cada dono (`assessor_avisos`, tipo `notas`, chave = nome do smart note);
    - o documento é lido uma vez e só depois de reivindicar;
    - leitura que falha fica `falhou` e não volta a ser tentada a cada 5 min;
    - texto livre com a janela de 24 h aberta; fora dela, o template **`m4_notas_reuniao`** ({{1}} = a reunião, {{2}} = os passos numa linha).
  - **A mensagem**: «A reunião *X* terminou. Os próximos passos que o Gemini anotou: • … Quer que eu anote os seus e mande um recado para cada um dos outros? É só dizer. Anotações: <link>».
    - O «sim» não confirma nada: não há proposta aguardando, então vai para o modelo, que anota as pendências do dono e chama `propor_recados`, que pede o próprio «sim».
    - Sem a seção, a mensagem leva o link e «cole aqui o que ficou combinado», **sem inventar passo**.
  - **Painel**: o template novo para copiar, e o subtítulo da Agenda do Google diz o que o Google vai pedir: as reuniões do Meet e os arquivos que o Meet cria, «nada além disso do Drive».
  - **0065** (`20261008034949`): o CHECK `assessor_avisos_tipo_check` aceita `notas`.
    - Só acrescenta;
    - constraints: **358 · 1fc62001…** (mesma contagem; md5 novo pela troca do CHECK); sem `assessor_*`, 317 · 5830b8d1…, idêntico; livro 39;
    - números trocados em `scripts/impressoes_digitais.sql`.
  - **CLAUDE.md §5**: no Google Cloud do cliente OAuth, as APIs Calendar, Meet REST e Drive precisam estar ligadas. `drive.meet.readonly` é restrito, e a tela de consentimento «Interna» (Workspace) dispensa a verificação do Google. São 4 templates na Meta.
- **Régua**:
  - **Pasta limpa do `e8b43738`: 122 / 122 arquivos, 1.855 testes = 1.845 + 10; `tsc` 0.** No assessor: 10 → 11 arquivos, 221 → 231 testes.
    - +5 em `notas.test.ts`: português até o rodapé; inglês com CRLF, BOM e caixas de seleção, parando na seção seguinte; sem a seção dá `null` e o link; o título; a linha do template;
    - +5 na rotina: o dono recebe uma vez e a equipe não; o template fora da janela; sem permissão nada acontece; documento ilegível falha uma vez só; Google desconectado nem consulta.
  - **Mutações pegas**: tirar a parada no rodapé derrubou 4 testes; tirar a trava de «uma vez só», 2. As duas foram restauradas.
  - **Worktree**: build ok; nada de `notasProntas`, `textoDaNota`, `meet.googleapis` ou `drive.meet.readonly` no pacote do navegador; `routeTree` 0; porteira 0.
- **Não medido, e é o principal risco**:
  - **o formato real do documento do Gemini** exportado como texto: os títulos das seções e os marcadores vêm de exemplo construído, não de documento real. Se o Google escrever diferente, a mensagem cai no caminho do link e «cole aqui», que é seguro, e o ajuste é numa expressão regular de `notas.ts`;
  - **o filtro `end_time>="…"`** com essa sintaxe exata;
  - **o `files.export` aceitar `drive.meet.readonly`**;
  - **qual conta é conectada**: as anotações moram no Drive da conta Workspace («Drive of Gustavo Medeiros», nas capturas). Se o Théo for conectado a outra conta, não há anotação para ler.
  - Os quatro se medem na primeira reunião real com o Gemini ligado. 🔴 Sem teste com dado real meu: nada aqui chamou o Google.
- **Privacidade**: os próximos passos passam pelo WhatsApp do dono e ficam em `assessor_mensagens`, como qualquer resposta do Théo. A equipe não recebe anotação nenhuma.
- **Reversibilidade**:
  - código: porta;
  - escopos: o Gustavo pode reconectar e desmarcar as duas permissões novas a qualquer momento, e a rotina passa a ver `null`;
  - 0065: porta enquanto não houver aviso `notas` gravado.
