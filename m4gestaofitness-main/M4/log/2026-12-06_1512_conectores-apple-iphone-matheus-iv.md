---
data: 2026-12-06T15:12:00Z
titulo: Conectores da Apple no Matheus IV — Calendário, Contatos e Lembretes lidos pelo app no iPhone (ramo assessor-apple)
estado: ramo, não publicado; migration 0164 SÓ O ARQUIVO, não aplicada
resumo: o app lê no aparelho (permissão do iOS) e manda à porta só o necessário; ferramentas de leitura e propostas iphone_evento/iphone_lembrete com «sim», gravadas pelo app; sem iCloud
area: assessor
tipo: build
---
- **A decisão** (pedido do Gustavo, 06/12): conectar Calendário, Contatos e Lembretes do iPhone «de verdade», com o app lendo no aparelho e repassando pela porta `/api/public/assessor-app`. 🔴 Nunca iCloud, CalDAV ou senha de app.
- **M4, ramo `assessor-apple`, commit `d993f101`**:
  - **porta**: POST `iphone_sync` troca o espelho inteiro (o lote novo entra, a conexão aponta para ele e o velho sai). Freio de 1 sincronização por minuto por conector, no servidor.
  - **porta**: POST `iphone_desconectar` exige `confirmado: true`, apaga o espelho e a conexão, e cancela as escritas que ainda aguardavam.
  - **porta**: POST `iphone_escrita` recebe do app se gravou ou não.
  - **porta**: o GET traz `iphone` com `{conexoes, escritas}`. Se a leitura falhar, vem `null` — «não sei» — e o resto do estado não cai, inclusive sem a migration aplicada.
  - **o que passa** (`src/lib/assessor/iphone.ts`):
    - contatos: só nome, telefones e e-mails; o resto é descartado;
    - eventos: só de −7 a +60 dias, sem notas nem participantes;
    - lembretes: só os em aberto;
    - limites: 5.000, 2.000 e 2.000 itens.
  - **ferramentas novas**:
    - `consultar_calendario_iphone`;
    - `listar_lembretes_iphone`;
    - `buscar_contato`, que procura nos Contatos do iPhone e nos contatos de fora;
    - `propor_evento_iphone` e `propor_lembrete_iphone`.
    - As cinco ficam **sem `strict`**: com elas estritas, o teste de limites deu 17 uniões, acima do teto de 16 (o 400 de 04/12).
  - **propostas** `iphone_evento` e `iphone_lembrete`:
    - têm a chave de permissão `iphone` (perguntar/nunca, sem «direto»);
    - a pergunta é «Posso gravar no seu iPhone?»;
    - depois do «sim», `executarProposta` enfileira em `assessor_iphone_escritas` e responde que quem grava é o app — «Sem o app aberto não consigo gravar no iPhone.»
  - **prompt** (`claude.server.ts`): ganhou o bloco iPhone.
- **Migration `0164_assessor_iphone`** (número conferido no `_journal.json`, que estava em 0163):
  - tabelas: `assessor_iphone_conexoes`, `_eventos`, `_contatos`, `_lembretes` e `_escritas`;
  - todas com RLS e **nenhuma policy**, `revoke all` de public, anon e authenticated, e grant a service_role;
  - CHECKs ampliados: `assessor_pendencias_acao_check` e `assessor_permissoes_chave_check`.
  - ⚠️ **NÃO aplicada**.
  - ⚠️ Os ramos `assessor-uber`, `assessor-despesas` e `assessor-google`, de outras sessões, podem também pegar o número 0164: conferir na hora do merge.
- **Medição**:
  - testes do assessor: de 404 para 427 (+23; arquivo novo `iphone.test.ts` com 13, ferramentas +8, núcleo +2);
  - suíte inteira, rodada no worktree (não na pasta limpa): 161 arquivos, 2.251 testes, todos passando;
  - `tsc --noEmit` limpo; porteira com 0 bloqueio.
- **App** (repositório local `m4-matheus-iv`, ramo `apple`, commit `7f97265`):
  - usa o `expo-calendar` 58.0.8 (API nova: `getCalendars`, `listEvents`, `listReminders`, `createEvent`, `createReminder`) e o `expo-contacts` (`Contact.getAllDetails` só com nome, telefones e e-mails);
  - sincroniza ao abrir e ao voltar ao primeiro plano, no máximo a cada 15 min por conector;
  - tela nova `configuracoes/iphone`: o que vai e o que não vai, escolha de calendários, sincronizar agora, e desconectar com «Sim, desconectar e apagar».
  - `SincronizadorIphone` grava a fila e avisa o M4.
  - `app.json` ganhou os textos de permissão em português. Pela introspecção, saem os quatro textos de Calendário e Lembretes (NSCalendars… e NSReminders…, comuns e FullAccess) e o NSContactsUsageDescription.
- ⭐ **O Expo Go não serve**: o `expo-calendar` lá é um stub que lança erro (`ExpoGoCalendarNextStub`, conferido no `node_modules` e na documentação do Expo). Calendário e Lembretes só funcionam numa build nova; Contatos funcionam no Expo Go, mas com o texto de permissão do próprio Expo Go.
- ⚠️ **Pendências**:
  - aplicar a 0164;
  - fazer a build do app;
  - na build, conferir de verdade a leitura de lembretes e a escolha da lista padrão para gravar (`isPrimary`/`allowsModifications`), que não foram testadas num aparelho;
  - falha ao gravar no iPhone vira `falhou` na fila, mas ninguém avisa a pessoa (decisão aberta);
  - reversibilidade: as tabelas são novas e os CHECKs só crescem.
