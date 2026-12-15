---
data: 2026-10-07 21:19 UTC
titulo: Assessor — conversa de gente no Sonnet 5.5, resumos do dia/noite/semana e lembretes por regra, configurados pelo próprio WhatsApp; 0062 aplicada; 119 / 1.779 na pasta limpa
estado: NÃO no main — ramo assessor-preferencias (1ad360e2 + este registro); 0062 JÁ APLICADA em São Paulo; o assessor segue inerte até a configuração externa
resumo: quatro ferramentas de configuração que valem sem «sim»; lembrete vira lista (null = regra da pessoa); rotinas.ts manda o aviso devido mais perto do início, com chave única, e os três resumos (texto na janela, template numa linha fora dela); limite de 200 mensagens/24 h; custo medido ~US$ 0,02 por pedido de agenda no Sonnet; suíte 119 / 1.779 = 1.738 + 41
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «o assessor também pode ter comportamento humano e responder perguntas? e ser configurável? por exemplo eu pedir pra ele todo dia tal horário me mandar todos meus compromissos do dia e também que me lembre x tempo antes de tal compromisso ou ter isso como regra?».
- **Custo, pedido por ele antes de decidir**. Medi as instruções e as ferramentas: ~6.000 caracteres, ~2.300 tokens com a parte fixa da API. Pelos preços da skill da API:
  - **No Opus 5.5**: pedido de agenda ~US$ 0,04 (2 rodadas); pergunta geral ~US$ 0,02 (1 rodada); «sim»/«não» custa zero (não chama o modelo); tom humano, + ~US$ 0,001.
  - **Exemplo de mês**, com 5 pessoas e 8 mensagens/dia cada: ~US$ 48 só agenda e ~US$ 60 com conversa geral.
  - **No Sonnet 5.5** é a metade. O cache de prompt começa em 512 tokens, então o prefixo passa a ser cacheado.
  - ⚠️ Não medido: o preço da transcrição (`gpt-transcribe`) e o template de utilidade da Meta no Brasil, sem número aqui.
- **Decisões dele (07/10)**:
  - **Conversa**: geral, com tom humano, sem internet e sem dados do M4.
  - **Modelo**: Sonnet em vez de Opus («acredito que não teria necessidade do opus para esse tipo de ação»).
  - **Lembretes**: antecedência por pessoa, mudar o lembrete depois, e (para o dono) lembrar também o que foi criado direto no Google.
  - **Resumos**: do dia, da noite e da semana.
  - **Configuração pelo WhatsApp**: vale direto, sem «sim».
  - Escolhi `claude-sonnet-5-5` com esforço `low` (o ponto de partida da documentação para conversa) e raciocínio adaptativo. Conferi na documentação: `disabled` não existe nesse modelo; mensagem de sistema no meio da conversa é suportada; o fallback é `"default"`.
- **Decisões minhas**:
  - **Limite de 200 mensagens por número em 24 h**: avisa uma vez, depois fica em silêncio; não baixa áudio nem chama o modelo.
  - **O resumo da noite é sobre AMANHÃ**: os dias escolhidos são os dias cobertos. Com dias úteis, ele sai domingo à noite e não sai sexta.
  - **O resumo sai na primeira execução depois do horário**, até 1 h depois.
  - **Aviso cujo momento é anterior à criação do compromisso não sai** (quem marca às 14:50 a reunião das 15:00 não recebe o aviso de «1 h antes»).
  - **Vários avisos devidos ao mesmo tempo**: sai só o mais perto do início.
- **O que mudou no código**:
  - **4 ferramentas novas**: `ver_preferencias`, `configurar_resumos`, `configurar_lembretes`, `alterar_lembrete`. A lista inteira está cravada num teste, e nenhuma toca a agenda. A trava do «sim» para marcar, remarcar e cancelar ficou intocada.
  - **Lembrete vira lista** (até 5, de 5 min a 7 dias). `null` = a regra da pessoa, e vale também para o que já existe.
  - **O dono vê o id `google:…`** na consulta. Um id `google:…` de evento que o próprio assessor criou mexe no compromisso, não no Google.
  - **`rotinas.ts` substitui o envio antigo**. Cada aviso tem uma chave `calendar|evento|início|minutos` em `assessor_avisos`, reivindicada antes do envio. Remarcar ganha aviso novo. Com o Google fora do ar, os lembretes do que o assessor marcou continuam saindo. Resumo reivindicado e não enviado fica «falhou» com o motivo.
  - **A equipe recebe só o que ela marcou.**
  - **Template novo `m4_resumo_agenda`**: {{1}} = período, {{2}} = compromissos numa linha só, cortada em ~700 caracteres com «… e mais N». Variável de template não aceita quebra de linha.
- **0062 aplicada em São Paulo** (`20261007211634`). Antes, medi: `assessor_compromissos`, `assessor_numeros`, `assessor_mensagens` e `assessor_pendencias` com **0 linhas**. A troca do lembrete único pela lista não apagou dado; o `update` que copia o que houvesse está na migration por princípio.
  - Três tabelas novas, com RLS e as duas metades revogadas. O `authenticated` só insere em números e preferências e não apaga em lugar nenhum; o `anon` não alcança nenhuma.
  - Conferi que a coluna antiga saiu e ficou só `lembretes_minutos`.
- **Impressões digitais**:
  - **Constraints**: 347 = 338 − 2 + 1 + 4 + 2 + 4. Sem `assessor_*`, **317 · `5830b8d1…`, idêntico**.
  - **Livro do Supabase**: 36. **Tabelas**: 97. **Linhas**: 123.691.
  - **Concessões** (145 · 65 · 121), **Vault** (3 · `e26e5d27…`) e **policies `legal_*`** (26 · `4bf5a953…`): iguais.
- **Mutações**:
  - mandar o aviso mais longe em vez do mais perto derruba 2 testes;
  - mostrar à equipe o que outra pessoa marcou derruba o teste de privacidade dos resumos.
- ⚠️ **Erro meu, pego pelo teste**: o modelo falso do teste do núcleo ainda mandava o campo antigo `lembrete_minutos`. A validação recusou, e 15 testes falharam por um motivo só; o código estava certo.
  - O resumo curto da tela dizia «lembretes sem lembrete»; virou «sem lembretes».
- **Régua**:
  - worktree: `tsc` 0; 119 arquivos · 1.779 testes.
  - **Pasta limpa do `1ad360e2`: 119 de 119 arquivos, 1.779 testes = 1.738 + 41** (o assessor foi de 114 para 155). `tsc` 0.
  - Build ok, com 0 código de servidor no pacote do navegador. `routeTree` intocado. Porteira com 0 bloqueio.
  - CLAUDE.md §1 atualizado para 119 / 1.779.
- **O que falta, do Gustavo**: além do que já estava na lista, criar o template **`m4_resumo_agenda`** (Utilidade, pt_BR, {{1}} período, {{2}} compromissos). Sugestão de corpo: «Sua agenda para {{1}}: {{2}}. Para marcar, remarcar ou cancelar, é só responder aqui.». Sem ele, os resumos só chegam a quem escreveu ao assessor nas últimas 24 h.
- **Não medido**: o tom e a qualidade das respostas no Sonnet. Sem a chave, o primeiro teste real é a primeira conversa.
- **Reversibilidade**:
  - **Código**: porta. Está num ramo.
  - **0062**: as três tabelas novas saem com `drop table`. Voltar a lista para coluna única pede outra migration, sem dado a perder enquanto ninguém usou.
