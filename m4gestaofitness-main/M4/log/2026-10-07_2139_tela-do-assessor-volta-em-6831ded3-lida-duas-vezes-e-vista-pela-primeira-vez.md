---
data: 2026-10-07 21:39 UTC
titulo: A tela do assessor volta em 6831ded3 (PR #48) — lida duas vezes pelo Chrome e vista renderizada pela primeira vez; o erro 42703 acabou
estado: NO AR em 6831ded3; o assessor segue inerte — só META_WA_TOKEN existe das 9 variáveis que a tela lista
resumo: merge do PR #48 às 18:37:20 −03, diff 0 contra 7400dc6c; as consultas da tela nova passam no banco; as quatro sondas iguais às de antes (403 · 503 · 401 · 302, gru1); a tela em produção mostra o template dos resumos e os avisos em 24 h (código novo), idêntica nas duas leituras; captura depois do splash: layout certo no casco do Finance
area: integracao
tipo: registro
---

- **O merge**: o Gustavo fez o merge do PR #48 às 18:37:20 −03, gerando `6831ded3`. `git diff 7400dc6c 6831ded3` dá **0 linha**.
- **O que estava quebrado** ([[2026-10-07_2132_erro-a-0062-aplicada-antes-do-merge-quebrou-a-tela-do-assessor-em-producao]]) **voltou**:
  - **No banco**, as consultas da tela nova (`lembretes_minutos`, `assessor_preferencias`, `assessor_avisos`) passam sem erro, com 0 linhas cada.
  - **Na produção**, lida pelo Chrome do Gustavo numa aba nova, só leitura, com a sessão dele, a tela Finance → Integração → Assessor carrega. As **duas leituras do DOM saíram idênticas**.
  - Ela mostra «Template dos resumos — m4_resumo_agenda» e «Avisos automáticos em 24 h — 0», que só existem no código novo: o deploy novo é o que está no ar.
- **A tela vista pela primeira vez**: a primeira captura pegou o splash do M4 por cima (o `tela.md` avisa); a segunda, 5 s depois, mostrou a tela dentro do casco do Finance:
  - selo «Não conectada» e «Conectar Google Agenda» como único botão cheio;
  - «Nenhum número cadastrado ainda» e o formulário de cadastro;
  - a lista das variáveis.
  - Nada cortado na largura do Mac. Em 390 px, não medido.
- **O que a tela diz da configuração (07/10 21:38 UTC)**: das 9 variáveis, só `META_WA_TOKEN` existe. Faltam `META_WA_ASSESSOR_PHONE_NUMBER_ID`, `META_APP_SECRET`, `META_WA_VERIFY_TOKEN`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` e `CRON_SECRET`.
- **Sondas**: webhook GET 403, POST 503 «not configured», lembretes 401, retorno do Google 302 para `?google=invalido`. As mesmas nas duas rodadas; home 200; `x-vercel-id gru1`.
- **Reversibilidade**: nada mudou nesta conferência; é só leitura.
