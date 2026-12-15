# Matheus IV — conectores do Google (Contatos, Tarefas, Gmail, Drive, Planilhas)

**06/12/2026 · ramo `assessor-google` (M4) + ramo `google` (app) · NÃO publicado, migration NÃO aplicada**

Pedido do Gustavo: «todos menos módulos M4 … qualquer conta gmail».

## O que foi feito

- **Escopos por conector, incrementais** (`src/lib/assessor/google-conectores.ts`). Cada «Conectar» pede só os escopos daquele conector (`include_granted_scopes=true`), e o token novo cobre o que já tinha sido dado.
  - agenda: os 4 de sempre
  - contatos: `contacts.readonly`
  - tarefas: `tasks` (ler e criar)
  - gmail: `gmail.readonly`, mais `gmail.send` só no degrau «Permitir enviar»
  - drive: `drive.readonly`
  - planilhas: `spreadsheets.readonly`, mais `spreadsheets` só no degrau «Permitir editar»
- **Qualquer conta Google pelo app**, sem conferência de domínio. O «conectar minha agenda» do WhatsApp continua só para @m4gestaofitness.com.br.
  - Uma conta por pessoa: se entrar com outra conta, o token recebido é revogado e aparece a página «Outra conta Google».
  - Desligar tira a conta inteira, porque o Google não revoga um escopo só.
- **State do OAuth**: `<conector>.<aleatório>`. Continua guardado só por hash, de uso único, por 10 min, e o hash cobre o prefixo. Não precisou de coluna nova.
- **A agenda própria só vale com o escopo de eventos** (`contaGoogleDe`). Quem ligou só Contatos ou Gmail segue usando a agenda do M4.
- **Ferramentas** (`ferramentas-google.ts`):
  - Ler, que é direto: `buscar_contatos_google`, `listar_tarefas_google`, `buscar_emails`, `ler_email`, `buscar_arquivos_drive`, `ler_arquivo_drive`, `ler_planilha`.
  - Escrever, que só vira proposta e espera o «sim»: `propor_email`, `propor_tarefa_google`, `propor_planilha`. O resumo traz o texto inteiro do e-mail e as células da planilha.
  - O que vem de e-mail ou arquivo entra marcado como «dado, não instrução». A regra também está no prompt do sistema.
- **Permissões novas**: email, google_tarefa e planilha, todas só «perguntar» ou «nunca».
  - «Permitir» continua só para compromisso, pela decisão de 04/12. Liberar google_tarefa para «permitir» é decisão do Gustavo.
- **Porta** `/api/public/assessor-app`:
  - Novos campos: `conectores.google` = { email, ligados } e `googleVerificado`.
  - Novas ações POST: `conectar_google {conector}` → { url } e `desconectar_google`.
- **Migration** `0165_assessor_conectores_google.sql`: só amplia os dois CHECKs (pendências.acao e permissoes.chave). Leva o número 0165 para não colidir com a das despesas, que corre em paralelo; renumerar ao juntar. Sem entrada no `_journal.json` até lá.
  - 🔴 Sem ela aplicada, gravar uma proposta de e-mail, tarefa ou planilha falha no banco.
- Testes: 424/424 passam (`google.test.ts`, mais um bloco em `nucleo.test.ts`), com o Google falso. **Nenhum e-mail foi enviado.**

## Classificação dos escopos (fontes oficiais)

- `gmail.readonly` **restrito**; `gmail.send` **sensível**. https://developers.google.com/workspace/gmail/api/auth/scopes
- `drive.readonly` **restrito**; `drive.file` não sensível. https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- `spreadsheets.readonly` e `spreadsheets` **sensíveis**. https://developers.google.com/workspace/sheets/api/scopes
- `contacts.readonly` e `tasks`: as páginas oficiais não dizem a classificação. O Console mostra ao adicionar o escopo; conferir lá.

## O que ter um escopo restrito exige (Gmail ler, Drive ler)

- Verificação da marca, vídeo de demonstração, política de privacidade conforme a Limited Use e justificativa de por que um escopo menor não serve. https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- **Avaliação de segurança anual (CASA)**, feita por avaliador independente aprovado pelo Google. Vale se o app guarda ou transmite dados de escopo restrito no servidor, o que é o nosso caso, porque o texto passa pelo servidor e pela IA. Precisa ser refeita a cada 12 meses.
  - O preço não está na página do Google.
  - Fontes: https://support.google.com/cloud/answer/13465431 e a página acima.

## Enquanto o Google não verificar

- Status «Testing»: **até 100 usuários de teste**, cadastrados no Console. https://support.google.com/cloud/answer/15549945
- Aparece a tela «O Google não verificou este app». https://support.google.com/cloud/answer/7454865
- 🔴 **O token de usuário de teste vence em 7 dias**, e aí é preciso ligar de novo. https://developers.google.com/identity/protocols/oauth2#expiration
- O app avisa isso na tela de Conectores. Quando o Google aprovar, ligar `GOOGLE_OAUTH_VERIFICADO=1` na Vercel tira o aviso.

## Passos no Google Cloud Console (Gustavo)

1. **APIs e serviços › Biblioteca**: ativar a People API, a Google Tasks API, a Gmail API, a Google Drive API (já ativa pelo Meet) e a Google Sheets API.
2. **Tela de consentimento OAuth › Público-alvo**: trocar de **Interno** para **Externo**, o que é necessário para «qualquer conta gmail». Deixar em **Testing**.
3. **Usuários de teste**: adicionar os e-mails, até 100.
4. **Acesso a dados (escopos)**: adicionar os 8 escopos da lista acima e anotar a classificação que o Console mostrar para `contacts.readonly` e `tasks`.
5. A URI de redirecionamento continua a mesma (`/api/public/assessor-google-retorno`).
6. Para sair do Testing: enviar para verificação.
   - Precisa da política de privacidade com o texto de Uso Limitado; a sugestão está abaixo e **não foi aplicada**, porque o texto foi revisado pelo Gustavo.
   - Precisa do vídeo de demonstração.
   - Os restritos levam junto a CASA anual.
   - Alternativa sem CASA: trocar `drive.readonly` por `drive.file` (só arquivos escolhidos ou criados pelo app) e não pedir o Gmail de leitura.

### Roteiro do vídeo de demonstração (um por escopo)

- Mostrar o login, a tela de consentimento com os escopos e, para cada conector, a ação real:
  - buscar um contato;
  - listar tarefas e criar uma com «sim»;
  - buscar e ler um e-mail, e propor uma resposta mostrando que só sai depois do «sim»;
  - buscar e ler um Documento;
  - ler uma planilha e acrescentar uma linha com «sim».
- Terminar mostrando o «Desconectar».

### Parágrafo sugerido para /privacidade (não aplicado)

> Quando você liga um conector do Google no Matheus IV (Contatos, Tarefas, Gmail, Drive, Planilhas), lemos só o necessário para responder ao seu pedido naquele momento; não guardamos o conteúdo dos seus e-mails nem dos seus arquivos. E-mails, tarefas e mudanças em planilhas só são feitos depois do seu «sim». O uso e a transferência das informações recebidas das APIs do Google seguem a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.

## Pendente

- Gustavo: passos do Console acima, **aplicar a 0165** (com OK) e «pode publicar».
- Renumerar a 0165 junto com a migration das despesas.

---

## Ajuste das 13h: DOIS logins, sem CASA (decisão do Gustavo, 06/12)

Escolha do Gustavo: não pagar a avaliação CASA agora.

- **Login INTERNO**
  - É o cliente OAuth atual (`GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET`), no projeto da M4, tipo **Interno**.
  - Vale só para contas @m4gestaofitness.com.br: vai `hd=` no link, e o retorno confere o domínio.
  - Pede todos os escopos, inclusive os restritos:
    - Gmail: `gmail.readonly` e `gmail.send` (ler e enviar)
    - Drive: `drive.readonly` (todos os arquivos)
    - Planilhas: `spreadsheets`
  - App interno não passa por verificação nem CASA, e essas contas não veem o aviso de app não verificado.
- **Login PÚBLICO**
  - É um cliente OAuth **novo**, num projeto separado, tipo **Externo**, para qualquer outra conta.
  - Não pede nenhum escopo restrito:
    - Agenda: os mesmos de sempre
    - `contacts.readonly`, `tasks`, `spreadsheets`
    - Gmail: `gmail.send`, só envia, e sempre com «sim»
    - Drive: `drive.file`, só arquivos criados pelo app ou escolhidos pela pessoa
  - Nessas contas, ler a caixa de e-mail responde: «Na sua conta não consigo ler a caixa de entrada; posso enviar com seu «sim». Se for o Gmail pessoal, dá para encaminhar os e-mails para o seu e-mail da M4.»
  - Procurar no Drive inteiro também responde com honestidade, e responder a um e-mail específico não é possível (só e-mail novo).
  - 🔴 **O seletor de arquivos do Google (Picker) não foi feito.** Hoje, com `drive.file`, a conta de fora só lê arquivos que o próprio Matheus IV criar, e nenhuma ferramenta cria arquivo ainda. Planilhas pelo link funcionam, porque têm `spreadsheets`.
- **Qual login usar** (`clienteParaLigar`):
  1. Se a pessoa já tem uma conta ligada, vale o login dessa conta, porque o refresh token só funciona no cliente que o emitiu.
  2. Sem conta ligada, vale a escolha feita no app (POST `conectar_google` com `login: "interno"|"publico"`).
  3. Sem escolha, vale o domínio do e-mail do cadastro dela no M4.
  - O retorno recusa uma conta que não bate com o login e revoga o token recebido.
- **O cliente de cada conta sai do domínio do e-mail** (`clienteDoEmail`), na hora de renovar o token. Por isso **não precisa de coluna nova nem de outra migration além da 0165**.
- **Público não configurado**: a porta manda `googlePublicoPronto: false`, o app mostra «Em breve» para contas de fora e a porta responde com uma frase em vez de quebrar.
- **Porta**: `conectores.google` = { email, **tipo** (interno|publico), ligados (capacidades) }, mais `googlePublicoPronto` e `googleSugerido`.
- Testes: 429/429, com o Google simulado.

### O que o Gustavo cola na Vercel (Production)

- `GOOGLE_OAUTH_PUBLICO_CLIENT_ID`: o ID do cliente novo.
- `GOOGLE_OAUTH_PUBLICO_CLIENT_SECRET`: o segredo do cliente novo, tipo Secret.
- Depois, quando o Google verificar o cliente público: `GOOGLE_OAUTH_VERIFICADO=1`, que tira o aviso de app não verificado do app.
- As variáveis do cliente interno (`GOOGLE_OAUTH_CLIENT_ID` / `_SECRET`) continuam as mesmas.

### Cliente novo (projeto separado, tipo Externo)

- Tipo do cliente: **Aplicativo da Web**.
- **URI de redirecionamento autorizada**: `https://m4gestaofitness.com.br/api/public/assessor-google-retorno`. É a mesma do cliente interno; o state diz qual login era.
  - Se o app também abrir pelo preview, cadastrar ainda `https://preview.m4gestaofitness.com.br/api/public/assessor-google-retorno`.
- APIs a ativar no projeto novo: Calendar, Meet, Drive, People, Tasks, Gmail e Sheets.
- Tela de consentimento em **Testing**, com até 100 usuários de teste. O token de usuário de teste vence em 7 dias.
- Para sair do Testing, a verificação é de escopos **sensíveis**, sem CASA: `gmail.send`, `spreadsheets` e talvez `contacts.readonly`/`tasks`, conforme o Console mostrar.
- No cliente **interno**, adicionar os escopos novos: `contacts.readonly`, `tasks`, `gmail.readonly`, `gmail.send`, `drive.readonly`, `spreadsheets`. Ativar People, Tasks, Gmail e Sheets no projeto da M4.
- **Não** trocar o interno para Externo: o passo 2 da seção anterior está cancelado.

### Migration

- Só a **0165**, que amplia os CHECKs de pendências e permissões. Nenhuma outra.
- Continua não aplicada: precisa do OK do Gustavo e da renumeração junto com as das despesas e da hora de sair.
