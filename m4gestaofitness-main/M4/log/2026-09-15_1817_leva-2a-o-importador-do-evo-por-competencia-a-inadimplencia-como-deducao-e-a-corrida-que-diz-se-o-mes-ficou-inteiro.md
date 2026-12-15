---
data: 2026-09-15 18:17 UTC
titulo: Leva 2a da DRE por natureza — o importador do EVO anda por competência (regime A), o não recebido vira «Inadimplência do mês», «Balance due» vira venda, a corrida diz se o mês ficou inteiro (evo_dump_runs, migration 0058 aplicada) e a hora local ganha o fuso; régua limpa em 96 / 1.332
estado: NÃO no main — ramo `dre-por-natureza` 56e2b596 (5 commits à frente de origin/main 4ebfe309), empurrado. Migrations 0057 e 0058 APLICADAS em produção (terceiro livro 32 · 20260915180928). Produção roda o motor velho; a 0058 só cria tabela vazia. A importação nova NÃO foi executada contra o EVO (exige credencial, logado — é do Gustavo)
resumo: `importarRecebimentos` passa a varrer `/receivables` por `competenceDate`, guarda TODOS os status da filial (recebido, em aberto, cancelado), substitui o mês pela janela de competência, carimba −03:00 nas cinco datas (o EVO manda hora local sem fuso; a meia-noite caía no dia anterior) e grava a corrida em `evo_dump_runs` (`complete` só quando a varredura chegou ao fim; `next_skip` para continuar — o dump truncado do registro 1504 passa a ter nome). A prévia lê por competência com `raw->>cancellationDate` e `agregarDump` (módulo puro, testado): vendas = bruto dos não cancelados, inadimplência = o que não foi recebido, taxa só do recebido, cancelados à parte; mês pela metade ou dump antigo trava o lançamento no `LancarEvoDialog`. `EVO_DRE_ROWS` ganha `inadimplencia`; «Balance due» sai de «fora» e vira `vendas`. Régua na pasta limpa do commit: tsc 0 · `vite build` ok · **96 arquivos / 1.332 testes** (leva 1: 95 / 1.318; +1 arquivo, +14). Impressões digitais remedidas (constraints 317, 88 tabelas, terceiro livro 32)
area: finance
tipo: registro
---

## O que a leva 2a fez (commit `56e2b596`)

- **`src/lib/integrations/evoCompetencia.ts`** (puro, sem rede, sem banco): `paraTimestampSp` (hora local sem fuso → `-03:00`; com fuso fica; só data → meia-noite de São Paulo; vazio → null), `janelaCompetencia(year, month0)` (datas civis inclusivas para a API; `[iniIso, fimIso)` = meia-noite de São Paulo em UTC), `agregarDump(rows)` (regime A).
- **`importarRecebimentos`**: `campo: "competenceDate"`; filtro só de filial; delete pela janela de `competence_date`; timestamps carimbados; `evo_dump_runs` upsert no começo (`complete = false`, `next_skip = 0`) e no fim (`complete = !partial && !error`, `items`/`requests` acumulados, `finished_at`). O diagnóstico (`descStatus`, `descCancelado`) continua medindo, mas não descarta mais.
- **`evoImportPreview`**: janela de competência; `select("payment_type, amount, amount_paid, status, cancellation_date:raw->>cancellationDate")`; `agregarDump`; responde `inadimplencia`, `cancelados {count, gross, pago}`, `completo: boolean | null` (`null` = sem corrida por competência: dump antigo ou nenhum); `error` quando `completo === false`.
- **`EVO_DRE_ROWS`** = vendas · gympass · totalpass · taxas · **inadimplencia**; `evoDreAtual`/conferência com o campo novo; a conferência lê o dump de recebíveis por competência (o de vendas continua por data de venda).
- **`evoFormas.ts`**: `"balance due": { tipo: "linha", linha: "vendas" }` — antes «fora: saldo em aberto»; o teste `evoFormas.test.ts` virou com o porquê (todos os 73 não recebidos de ago/26 eram Balance due, registro 1412).
- **Tela `integracao-evo.tsx`**: prévia diz «competência · N recebíveis do mês», selo «importação completa / parcial / dump antigo — reimporte por competência», linhas Vendas (bruto), Taxas (estimativa do EVO), **Inadimplência do mês**, Cancelados; o diagnóstico deixa de chamar status/cancelamento de «descartados». **`LancarEvoDialog`**: rótulo da inadimplência; a trava «parcial» passa a valer para `completo !== true` (mês pela metade OU dump antigo), com o botão «Reimportar por competência» no caso antigo.
- **Migration 0058 `evo_dump_runs`** (`unit_id, year, month, campo, complete, next_skip, items, requests, started_at, finished_at, updated_by`; unique por unidade/mês/campo; `check month 0–11`): RLS ligado; `revoke all … from public, anon, authenticated` e `grant … to service_role` e depois `to authenticated` (a policy é o cinto); policy «evo_dump_runs admin» = `is_approved ∧ has_role admin`, igual à do dump. **Aplicada 18:09 UTC**; medido depois: RLS true, anon sem grant nenhum, terceiro livro **32 · 20260915180928**. `types.ts` ganhou a tabela escrita à mão (regenerar o arquivo traria diffs de outras sessões).
- **`impressoes_digitais.sql`**: constraints **317 · 82d56224…** (+3 = pkey, unique, check da 0058), **88 tabelas**, terceiro livro **32**; o md5 das policies `legal_*` mudou entre 10/09 e 15/09 (26 · 4bf5a953…) por migration de outra sessão (a 0054) — anotado para conferir com o registro daquela sessão; a 0058 não toca `legal_*`.
- **Testes**: `evoCompetencia.test.ts` (fuso, janela — ago/26 = `[2026-08-01T03:00Z, 2026-09-01T03:00Z)`, dezembro e bissexto —, agregação com 8 linhas escolhidas à mão, e a régua da competência de ago/26: 215.950,59 = 205.713,29 + 10.237,30). Régua: 96 / 1.332.

## Decisões que tomei sozinho, com a medida

- **Balance due é venda, não «fora».** No regime de caixa ele não era dinheiro; por competência é a dívida que sobrou de um cancelamento — a venda existe. Reversível: uma linha em `FORMAS_DECLARADAS`.
- **Tudo vai para o dump** (não só `received`): quem decide é a leitura. Sem isso não há inadimplência nem cancelados medidos. O custo é o dump crescer ~10 % (os cancelados e os em aberto).
- **Mês pela metade trava o lançamento** — e dump antigo também. Antes, um mês truncado em 18/03 virava número.
- **Fuso −03:00 fixo** (sem horário de verão desde 2019). Os dumps antigos ficam 3 h deslocados até serem reimportados; a janela de competência é por instante, então uma linha das 00:00–02:59 do dia 1 de um dump antigo cai no mês anterior até a reimportação — inofensivo (prévia marca «dump antigo» e trava).
- Taxas continuam vindo da estimativa do EVO (2 %) na linha `taxas`, com o rótulo «estimativa do EVO» — a taxa real é do extrato (registro 1504) e entra com a Conciliação/Caixa.
- Numeração **0058** (0054 aplicada e 0055/0056 reservadas por outra sessão; 0057 é a leva 1).

## ⚠️ Erros meus

- Encadeei `grep -c "tela-teste" … && git commit` — `grep -c` sai com 1 quando a contagem é 0, e o commit não aconteceu; o `git status` mostrou o staged intacto e o commit foi refeito. Contagem zero é sucesso para mim e «falha» para o grep.

## ⏳ Pendências

- **Executar a importação nova de verdade** (logado, `http://localhost:5175` ou o preview da Vercel do ramo): reimportar ago/26 de RDP por competência e conferir com a sonda (240.207,89 bruto · 170 cancelados · 215.950,59 líquido · 10.237,30 inadimplência) — é a prova de que o importador e o `agregarDump` batem com a API; depois reimportar mar–set nas três unidades (os dumps antigos ficam marcados até lá).
- Regime de caixa do DAS e o parcial/definitivo (3º dia útil × fim de M+1): a corrida por competência de um mês corrente é sempre «incompleta» no sentido de negócio (C+30 ainda por cair) mesmo com `complete = true` — o fechamento em dois tempos é a leva da tela de Lançamentos.
- Levas seguintes: (2b) a tela de Lançamentos por natureza (mockup final); (3) a aba Caixa; (4) o portal.
- A conferência (`evoConferencia`) ainda compara `vendasCompetencia` do dump de vendas (por data de venda) com o DRE — com o DRE por competência a comparação muda de sentido; revisar na leva 2b.
- Sonda `tela-teste-sonda-evo.tsx` (andaime) continua no clone principal para reconferir.
