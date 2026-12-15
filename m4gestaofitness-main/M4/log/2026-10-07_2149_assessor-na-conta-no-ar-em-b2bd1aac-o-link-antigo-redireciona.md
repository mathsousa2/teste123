---
data: 2026-10-07 21:49 UTC
titulo: O assessor em M4 → Conta, no ar em b2bd1aac (PR #49) — o link antigo do Finance redireciona, a seção lida duas vezes e vista depois do splash
estado: NO AR em b2bd1aac; o assessor segue inerte (só META_WA_TOKEN existe das 9 variáveis)
resumo: merge às 18:47:20 −03, diff 0 contra d08f3bd8; o retorno do Google já devolve 302 para /conta?secao=assessor&google=…; /finance/integracao-assessor cai em /conta?secao=assessor; a seção aparece no índice da /conta e as duas leituras do DOM são idênticas; captura depois do splash: casco do M4, cartões rounded-2xl, botão no acento off-white da área M4
area: integracao
tipo: registro
---

- **O merge**: o Gustavo fez o merge do PR #49 às 18:47:20 −03, gerando `b2bd1aac`. `git diff d08f3bd8 b2bd1aac` dá **0 linha**.
- **Prova de que o deploy novo está no ar**, sem login: a sonda do retorno do Google agora dá **302 para `/conta?secao=assessor&google=invalido`** (antes ia para `/finance/integracao-assessor`). As outras sondas não mudaram: webhook GET 403, POST 503, lembretes 401; home 200; `x-vercel-id gru1`.
- **O link antigo**: aberto no Chrome do Gustavo, numa aba nova, só leitura, `https://m4gestaofitness.com.br/finance/integracao-assessor` terminou em **`/conta?secao=assessor`**, com o título «Meu perfil — M4 Gestão Fitness».
- **A seção**: o índice da `/conta` mostra Meus módulos, Dados pessoais, E-mail de acesso, Senha, Notificações e **Assessor do WhatsApp**, este marcado. As **duas leituras do DOM saíram idênticas**, com todos os blocos (agenda do Google, quem pode usar, ligação com a Meta e a Vercel, atividade).
- **A captura**: a primeira pegou o splash do M4 («Carregando…»); a de 6 s depois mostrou:
  - o rail e a faixa «MEU PERFIL — vale em todos os módulos»;
  - o índice à esquerda;
  - os blocos no mesmo cartão das outras seções;
  - «Conectar Google Agenda» no acento off-white da área M4 (o par `--primary`/`--primary-foreground` que a `/conta` já sobrescreve, 17,72:1).
- **Não medido**: o menu do Finance sem o item (deve ter saído com o `registry.ts`, mas não abri o menu); a seção em 390 px.
- **Reversibilidade**: nada mudou nesta conferência; é só leitura.
