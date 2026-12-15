---
data: 2026-12-06T15:46:00Z
titulo: Matheus IV — integração das quatro frentes (Uber, despesas, Google, Apple) no ramo assessor-integracao; migrations renumeradas 0168–0170
estado: EM ANDAMENTO — ramo assessor-integracao + preview avançado; migrations NÃO aplicadas; NÃO no main (aguarda OK das migrations e «pode publicar»)
resumo: Os ramos assessor-uber, assessor-despesas, assessor-google (com 529cb6e5) e assessor-apple juntos sobre o main d7f11fa3; conflitos resolvidos mantendo os dois lados; 0164/0165/0166 viraram 0168/0169/0170 porque a 0167 já está aplicada; a 0169 recria os CHECKs com a união.
area: assessor
tipo: build
---

- **Base:** `origin/main` em `d7f11fa3` (0167 uso da IA, aplicada — `supabase_migrations.schema_migrations` termina em `0167_assessor_uso_ia`, 06/12 15:30 UTC). Merges sem squash: `7a9d465e` (uber), `0220ebd3` (despesas), `250d13a3` (google), `c09449e9` (apple + renumeração).
- **Conflitos (todos «os dois lados»):** `nucleo.ts` (corrida do Uber + relatório de gastos no mesmo turno: o texto com o link vai junto com `relatorioGastos`; portas `buscarDestinos` + `google` + `iphone`), `ferramentas.ts` (preparar_uber + FERRAMENTAS_GASTOS + FERRAMENTAS_GOOGLE + as 5 do iPhone; tipos de resultado `corrida`/`confirmacaoGasto`/`relatorioGastos`), `claude.server.ts` (blocos Uber, Gastos, Google e iPhone no sistema), `rotinas.ts` (contas `modelos` + `gastos`), `canal-app*.ts` (estado com `gastos`, `google` e `iphone`), `deps.server.ts`, `permissoes.ts` (chaves `email`, `google_tarefa`, `planilha`, `iphone`), `tipos.ts` (propostas e-mail/tarefa/planilha + iphone_evento/iphone_lembrete), `assessor-app.ts` (POST de gastos, Google e iPhone), e os testes (listas ordenadas de ferramentas; blocos de describe fechados).
- **Migrations — três livros conferidos:** `_journal.json` do main termina em idx 164 = `0167_assessor_uso_ia`; banco (só leitura) idem. A **0164 «hora de sair»** existe só no ramo LOCAL `assessor-hora-de-sair` (não no main, não aplicada) — o número 0164 fica com ela; quando ela for juntada precisará de número depois de 0170.
- **Ordem de aplicação (nova numeração):**
  1. `0168_assessor_iphone` — 5 tabelas do espelho do iPhone + fila de escrita (RLS, sem policy, revoke anon/authenticated) e CHECKs com `iphone_evento`/`iphone_lembrete`/`iphone`.
  2. `0169_assessor_conectores_google` — recria os CHECKs `assessor_pendencias_acao_check` e `assessor_permissoes_chave_check` com a **UNIÃO** (base + iPhone + `email`/`tarefa_google`/`planilha`). Antes, o SQL do ramo Google tinha só base + Google: aplicado depois da do iPhone, derrubaria os valores do iPhone. Corrigido; o `checks.test.ts` compara com esta.
  3. `0170_assessor_despesas` — `assessor_despesas` (RLS, sem policy), `gastos_mes` no CHECK de `assessor_avisos.tipo` (única que mexe nele) e o balde privado `assessor-relatorios`.
  - Snapshots em cadeia 0167→0168→0169→0170; journal idx 165–167. Os arquivos 0164/0166_snapshot das frentes saíram.
- **Medição:** `tsc --noEmit` limpo; suíte na pasta limpa (`git archive`) = **166 arquivos / 2.381 testes**, main na mesma régua = **161 / 2.234** (+5 arquivos, +147 testes). Assessor: 28 / 557. Porteira 0 bloqueio (staged e sobre os 11 arquivos do diff); `tela-teste` no routeTree = 0, routeTree fora do commit.
- **Preview:** `preview` avançado sem reescrever (`12523776`, pai `870684d4`) → https://preview.m4gestaofitness.com.br. ⚠️ O preview fala com o banco de PRODUÇÃO e as migrations 0168–0170 **não estão aplicadas**: anotar gasto, propostas de e-mail/tarefa/planilha/iPhone e a sincronização do iPhone falham ao gravar até aplicar. Uber e leitura do Google não dependem de migration.
- **Reversibilidade:** ramo novo e avanço do preview — desfazer é apontar o preview de volta (avançando) e apagar o ramo; nada no main nem no banco.
- ⏳ **Falta para publicar:** OK do Gustavo para aplicar 0168→0169→0170 (nessa ordem); variáveis `GOOGLE_OAUTH_PUBLICO_CLIENT_ID/SECRET` na Vercel (ele colou em 06/12, conferir só os nomes); «pode publicar»; build nova do app (expo-calendar) para Calendário/Lembretes do iPhone.
