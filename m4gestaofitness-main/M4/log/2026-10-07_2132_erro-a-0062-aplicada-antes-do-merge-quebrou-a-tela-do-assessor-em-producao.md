---
data: 2026-10-07 21:32 UTC
titulo: ERRO DO ASSISTENTE — a 0062 foi aplicada antes do merge do código, tirou colunas que o main ainda lê, e a tela do assessor em produção dá erro 42703 até o PR das preferências entrar
estado: QUEBRADO em produção (main f423c1c2 + banco com 0062) — a correção é o merge do ramo assessor-preferencias; regra nova no banco.md, no mesmo ramo
resumo: o main lê lembrete_minutos e lembrete_resultado (admin.functions.ts:83 e 10 pontos do deps.server.ts) e a 0062 tirou as duas; a mesma consulta no banco dá 42703; só a tela do assessor sofre, porque o webhook e o cron recusam antes de tocar o banco sem a configuração; nova regra: migration que tira coluna só depois do merge
area: banco
tipo: registro
---

- **O que aconteceu**: apliquei a `0062_assessor_preferencias_e_avisos` às 21:16 UTC, com o código dela ainda no ramo `assessor-preferencias`, sem merge. A 0062 tira `lembrete_minutos`, `lembrete_resolvido_em`, `lembrete_resultado` e `lembrete_erro` de `assessor_compromissos`.
- **O código no ar ainda lê essas colunas**. Medido com `git show origin/main:` em `f423c1c2`:
  - `src/lib/assessor/admin.functions.ts:83` (o painel) faz `.select("titulo, inicio, fim, lembrete_minutos, lembrete_resultado")`;
  - o `deps.server.ts` do `main` usa as colunas em 10 pontos.
- **Medido no banco**: a mesma consulta do painel dá `ERROR: 42703: column "lembrete_minutos" does not exist`. A tela Finance → Integração → Assessor (WhatsApp) em produção mostra «Não consegui carregar o painel» desde 21:16 UTC.
- **Alcance**: só essa tela, que ninguém usa ainda (o assessor não está configurado). O webhook recusa sem `META_APP_SECRET` (503) e o cron sem `CRON_SECRET` (401), os dois antes de qualquer consulta. Dado nenhum se perdeu: as tabelas estavam vazias, medido antes de aplicar.
- **Correção**: o merge do ramo `assessor-preferencias` (`1ad360e2`, medido na pasta limpa com 119 / 1.779), que já lê `lembretes_minutos`. Não reverti a migration: devolver as colunas seria outra mudança no banco para desfazer algo que o merge resolve.
- **Por que passou**: a pergunta que eu fiz antes de aplicar foi «as tabelas estão vazias?», que responde se a migration perde dado. A pergunta certa era também **«o código que está no ar hoje ainda lê o que esta migration tira?»**. O §0 diz que publicar é merge no `main`, mas o banco é um só e já é «produção» no instante em que se aplica.
- **Regra nova**, em `.claude/rules/banco.md` §4.3, neste mesmo ramo: migration que tira ou renomeia coluna só depois de o código que para de usá-la estar no `main`, ou em duas migrations (acrescenta agora, tira depois). A conferência é `git show origin/main:<arquivo> | grep <coluna>`.
- **E a 0061?** Ela foi aplicada antes do merge também, mas era só aditiva (tabelas novas). É o caso que a regra permite.
- **Reversibilidade**: o defeito some no merge, e a regra é texto, sem custo. A 0062 continua aplicada, e está certa para o código que vai entrar.
