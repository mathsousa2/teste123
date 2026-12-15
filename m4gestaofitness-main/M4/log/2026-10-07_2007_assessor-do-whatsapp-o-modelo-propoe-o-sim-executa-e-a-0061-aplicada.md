---
data: 2026-10-07 20:07 UTC
titulo: Assessor do WhatsApp — a equipe marca, consulta, remarca e cancela no Google Agenda; o modelo só propõe, o «sim» executa; 0061 aplicada; 81 testes novos (1.676 na pasta limpa)
estado: NÃO no main — ramo assessor-whatsapp (59d1362f + este registro), sem push; 0061 JÁ APLICADA em São Paulo; nada configurado na Meta, no Google nem na Vercel
resumo: assessor de agenda pelo WhatsApp com número próprio, só para números cadastrados; claude-opus-5-5 com ferramentas de ler e propor; executa só no «sim» (mutação pega por 5 testes); OAuth do Google com refresh token no Vault; lembrete por cron de 5 min; 0061 com RLS nas 6 tabelas; suíte 113+3 arquivos · 1.676 testes = 1.595 + 81
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «criar um assessor de WhatsApp do M4 que marcasse compromissos na agenda do Google».
- **Decisões dele (07/10)**, pelo questionário:
  - **Quem usa**: só a equipe, numa lista fechada de números.
  - **Onde grava**: numa agenda da conta Google dele.
  - **Número**: próprio, separado do Care. Ele perguntou se outro número era melhor e eu disse que sim: nenhuma resposta a «máquina parada» cai no assessor, e se o assessor tiver problema no número dele, o Care não é afetado.
  - **Escopo**: marcar, consultar, remarcar/cancelar e lembretes.
- **Decisões minhas**, que ele pode revisar:
  - **Dois papéis por número.** O `dono` vê os títulos da agenda e mexe em tudo que o assessor criou. A `equipe` vê só ocupado/livre e mexe só no que ela própria marcou. Sem isso, um sócio que perguntasse «o que tem amanhã?» veria a agenda pessoal do Gustavo. Recomendação: criar uma agenda «M4» dentro da conta e escolhê-la na tela.
  - **Modelo `claude-opus-5-5`**, esforço `low` (é conversa de WhatsApp), `fallbacks: "default"` ligado.
  - **Proposta vale 60 min.** Lembrete padrão de 30 min, ajustável na tela.
  - **Cancelar** apaga o evento no Google, que vai para a lixeira por 30 dias. No banco, só marca `cancelado_em`; não apaga a linha.
- **A trava, que é o centro do desenho**:
  - O modelo tem 6 ferramentas: `consultar_*`, `listar_*`, `propor_*` e `descartar_*`. Nenhuma escreve na agenda.
  - Cada `propor_*` grava uma linha em `assessor_pendencias`, com o resumo escrito PELO CÓDIGO a partir dos dados validados. O modelo não redige o resumo; o sistema o anexa ao texto do modelo, junto com «Responda *sim*…».
  - Quem executa é `nucleo.ts`, e só quando `lerResposta()` devolve `sim`. Isso exige uma resposta curta e inequívoca: «sim, mas às 16h» e «cancela» NÃO executam. «cancela» ficou de fora de propósito: diante de «Cancelo a reunião?» quer dizer sim, diante de «Marco?» quer dizer não.
  - **Medido por mutação**: troquei `resposta === "sim"` por `!== "nao"`. A primeira suíte pegou com **1** teste, e por acaso. Acrescentei 5 testes explícitos (4 frases que não executam e «o modelo não alcança a escrita»), e a mesma mutação passou a ser pega por **5**.
- **Segurança**:
  - O webhook exige a assinatura `X-Hub-Signature-256` sobre o corpo cru (com `META_APP_SECRET`); sem o segredo configurado, recusa tudo.
  - O webhook filtra pelo `phone_number_id` do assessor: mensagens do número do Care que cheguem ao mesmo app são ignoradas.
  - O `wamid` é único, então a reentrega da Meta não é processada duas vezes.
  - Número fora da lista fica registrado como `ignorada`, SEM o texto, e não recebe resposta.
  - O refresh token do Google vai direto para o Vault pela `assessor_google_guardar`, que segue a lição da 0037 (perguntar se o segredo existe, não se o ponteiro é nulo).
  - O `state` do OAuth é guardado por hash, com uso único e validade de 10 min.
  - O cron dos lembretes exige `CRON_SECRET`.
- **Celular brasileiro sem o nono dígito**: a Meta entrega muitos `from` como `55 + DDD + 8 dígitos`. `variantesTelefone()` casa as duas formas, e o `wa_id` recebido fica guardado para o lembrete ir para a forma que a Meta conhece.
- **0061 aplicada em São Paulo** (`supabase_migrations` 20261007200044). Mediu-se o que ficou no banco:
  - As 6 tabelas estão com RLS.
  - O `anon` não alcança nenhuma.
  - O `authenticated` só lê, através das policies de admin, e só insere em `assessor_numeros`. Não apaga em lugar nenhum.
  - A `assessor_oauth_estados` não abre para ninguém.
  - As 2 funções do Vault não são executáveis nem por `anon` nem por `authenticated`.
  - Concedi as funções só a `service_role`, e não ao `worker_banco` como diz o `banco.md`: o worker do OCR nunca usa o token do Google.
- ⚠️ **Aplicação**: enviei ao `apply_migration` o mesmo SQL do arquivo, mas sem os comentários. Os comandos são idênticos; o texto não é byte a byte.
- **Impressões digitais remedidas** (`scripts/impressoes_digitais.sql`), cada eixo COM e SEM `assessor_*`:
  - **Constraints**: 338 com o assessor; sem ele, 317 · `5830b8d1…`, idêntico a 15/09. São +21 (5+4+3+5+3+1).
  - **Portas do Vault**: 3 com o assessor; sem ele, 2 · `62607baa…`, idêntico.
  - **Policies `legal_*`** (26 · `4bf5a953…`) e **gatilhos** (34 · `3bfc6d76…`): idênticos.
  - **Linhas**: 94 tabelas, 123.691 linhas.
- ⚠️ **Achado que não é desta sessão**: o eixo de concessões estava anotado como 142 · 65 · 120 (10/09). Sem o assessor, dá **143 · 65 · 121**. Uma função alcançável por `authenticated` entrou entre 10/09 e 15/09 sem esse eixo ser remedido. As candidatas vêm da 0054: `legal_correcao_devolver`, `legal_correcao_marcar_aplicada`, `legal_correcao_pedir` e `legal_ve_finance`. As duas últimas não têm `has_role` no corpo. Vale conferir com o registro da 0054 se isso foi intencional.
- ⚠️ **O livro do drizzle** (`__drizzle_migrations`) está parado no id 31 desde 05/09: nenhuma migration aplicada pelo MCP entra nele. A 0061 também não entrou. Não é desta sessão, mas é dívida.
- **Lembretes**:
  - O cron da Vercel roda a cada 5 min, configurado em `vercel.config.crons` do nitro. Conferi que ele aparece no `.vercel/output/config.json` gerado pelo build.
  - Dentro da janela de 24 h o lembrete sai como texto livre. Fora dela, sai pelo template `m4_lembrete_compromisso`, que ainda não existe na Meta.
  - A linha é reivindicada (`lembrete_resolvido_em`) ANTES do envio. «Resolvido sem resultado» significa «não sei», e não «enviado».
- **Tela**: Finance → Integração → **Assessor (WhatsApp)**, só para admin, entrando no menu pela ficha do registro. Tem quatro blocos:
  - conexão com o Google e escolha da agenda;
  - quem pode usar;
  - variáveis de ambiente (só se existem, nunca o valor), URLs e nome do template;
  - atividade.
  - ⚠️ **Não renderizei a tela**: o `launch.json` do clone principal não aceita edição a partir do worktree, e o projeto não permite subir servidor pelo Bash. Montei a `tela-teste-assessor` e a apaguei sem rodar. O que foi medido é `tsc` e build. A leitura do DOM fica para o preview da Vercel, com o Gustavo logado na aba aberta pela ponte (a memória «medir preview da Vercel pela ponte»).
- **Régua**:
  - `tsc` 0 no worktree.
  - **Pasta limpa do commit** (`git archive 59d1362f`, `bun install --frozen-lockfile`): **113 arquivos passam + 3 não carregam, 1.676 testes**. A base limpa do `main` (`1d4b4350`) dá 108 + 3 e 1.595, então a soma é **1.595 + 81 = 1.676**, exata.
  - Os 3 arquivos que não carregam e os 4 erros de `tsc` da pasta limpa são o `cheerio`, que falta no `package.json` (pré-existente no `main`, também medido na base). No worktree passam porque o Node acha o `cheerio` no `node_modules` do clone principal. Ficou uma tarefa sugerida para isso.
  - Build ok, com 0 ocorrência de `api.anthropic.com` ou de nomes de segredo no pacote do navegador.
  - `routeTree` com 0 `tela-teste`; porteira com 0 bloqueio.
- **O que falta, tudo fora do código e tudo do Gustavo** (credencial não passa por mim):
  1. Registrar o número novo na mesma conta do WhatsApp Business do Care e anotar o phone number ID.
  2. Na Meta, no app, configurar o webhook com a URL `https://m4gestaofitness.com.br/api/public/assessor-whatsapp` e um verify token que ele mesmo gerar, e assinar o campo `messages`.
  3. Criar no Google Cloud um cliente OAuth do tipo «Aplicativo da Web», com o redirecionamento `https://m4gestaofitness.com.br/api/public/assessor-google-retorno`. ⚠️ A tela de consentimento precisa estar **em produção**: em «teste», o refresh token vence em 7 dias.
  4. Criar uma chave da API da Anthropic.
  5. Pôr 7 variáveis na Vercel: `META_WA_ASSESSOR_PHONE_NUMBER_ID` (config); `META_APP_SECRET`, `META_WA_VERIFY_TOKEN`, `ANTHROPIC_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID` (config), `GOOGLE_OAUTH_CLIENT_SECRET` e `CRON_SECRET`. Isso leva o §5 de 9 para 16 variáveis, e o CLAUDE.md precisa ser atualizado quando entrarem.
  6. Criar e aprovar o template `m4_lembrete_compromisso` (Utilidade, pt_BR, {{1}} título, {{2}} quando).
  7. PR e merge; depois, na tela, conectar o Google, escolher a agenda e cadastrar os números.
- **Não fiz**: push do ramo, PR, nenhuma configuração externa, nenhuma mensagem de teste. Também não editei o `M4/INDICE.md`, que tem edição não commitada de outra sessão no clone principal; a linha deste registro entra no índice na próxima curadoria.
- **Reversibilidade**:
  - **Código**: porta. É um ramo sem push.
  - **0061**: porta. São tabelas novas e vazias (1 linha de configuração); `drop table` das seis e `drop function` das duas desfazem tudo, sem tocar dado existente.
  - **Depois de ligado**: os eventos criados no Google ficam na agenda do Gustavo. Cancelar manda para a lixeira do Google, que guarda por 30 dias.
