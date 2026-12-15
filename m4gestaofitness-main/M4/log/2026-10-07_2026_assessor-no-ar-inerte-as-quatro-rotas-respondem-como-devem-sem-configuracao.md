---
data: 2026-10-07 20:26 UTC
titulo: Assessor do WhatsApp NO AR em 8ee443fa (PR #45) — e inerte: as quatro rotas respondem como devem sem configuração, lidas duas vezes, x-vercel-id gru1
estado: NO AR em 8ee443fa (merge do PR #45, diff de 0 linha contra cb22e17e); nada configurado na Meta, no Google nem na Vercel
resumo: merge às 17:25:35 −03; 404 → 403 na rota do webhook em ~20 s; webhook GET 403, POST 503 «not configured», lembretes 401, retorno do Google 302 para ?google=invalido — idênticos nas duas leituras; servido por gru1
area: integracao
tipo: registro
---

- **O merge**: o Gustavo fez o merge do PR #45 em 07/10 às 17:25:35 −03, gerando `8ee443fa`. `git diff cb22e17e 8ee443fa` dá **0 linha**: o `main` é exatamente o ramo que foi medido na pasta limpa (1.709 testes).
- **Antes**: `GET /api/public/assessor-whatsapp` respondia **404**, servido pela Vercel (`x-vercel-id gru1::gru1::…`). Passou para **403** cerca de 20 s depois de o polling começar (o polling começou ~40 s após o merge).
- **As quatro sondas**, nenhuma toca banco nem manda mensagem, **lidas duas vezes e idênticas**:
  - webhook `GET` sem parâmetros: **403**. Sem `META_WA_VERIFY_TOKEN`, a verificação recusa.
  - webhook `POST {}`: **503 «not configured»**. Sem `META_APP_SECRET`, o webhook recusa tudo antes de ler o corpo.
  - lembretes `GET` sem senha: **401**.
  - retorno do Google sem `code`: **302** para `/finance/integracao-assessor?google=invalido`.
  - `x-vercel-id`: `gru1::gru1::…`, a Vercel, não outro host (§6).
- ⚠️ **O cron já está registrado**: a Vercel chama `/api/public/assessor-lembretes` a cada 5 min e leva **401** até o `CRON_SECRET` existir. É inofensivo; só faz barulho no log da função.
- **Não medido**:
  - a tela Finance → Integração → Assessor (WhatsApp), que pede login de admin. A leitura do DOM é pela ponte, com o Gustavo logado;
  - o tempo máximo da função (o conector da Vercel não enxerga o projeto).
- **O que falta é só configuração, toda do Gustavo**: número na Meta, webhook, cliente OAuth no Google (em produção), as 8 variáveis na Vercel (contando `OPENAI_API_KEY` e `CRON_SECRET`), o template `m4_lembrete_compromisso` e, na tela, conectar o Google e cadastrar os números. Quando as variáveis entrarem, o §5 do CLAUDE.md passa de 9 para 17.
- **Reversibilidade**: porta. Reverter o merge tira as rotas. As tabelas da 0061 continuam no banco, vazias exceto a linha de configuração.
