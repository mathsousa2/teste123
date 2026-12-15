-- ════════════════════════════════════════════════════════════════════════
-- 0057 — A DRE por natureza económica: os ids que morreram no SCHEMA mudam
--        no DADO. Só UPDATE; nada se apaga (§4 do CLAUDE.md).
--
-- O `SCHEMA` de src/lib/finance/schema.ts passou de 8 grupos / 46 linhas com
-- `sign`/`isFinancing` para 11 grupos / 58 linhas com `papel` (registros
-- M4/log/2026-09-14_1730, 1921, 2026-09-15_1551 e 1603). Grupos que
-- sobrevivem mantêm o id; morreram `encargos` (→ `pessoal`) e `naoop`
-- (→ `financeiro` + `caixa`); três linhas trocaram de id:
--   imposto → das · juros → tarifas_bancarias · emprestimos → juros_fin + principal.
--
-- ── O QUE HÁ NO BANCO (medido em 15/09/2026, só SELECT) ─────────────────
--
--   monthly_entries  row_id 'imposto'  1 linha  (rdp 2026-5, 0,00)  → 'das'
--   monthly_entries  row_id 'juros'    1 linha  (rdp 2026-5, 0,00)  → 'tarifas_bancarias'
--   monthly_entries  row_id 'darf'     1 linha  (rdp 2026-5, 3.961,23) → FICA órfã, como a
--                    migration anterior decidiu (o DARF era o INSS lançado duas vezes)
--   extras           kind 'despesa'    row_id 'encargos'   1 (FGTS) → 'pessoal'
--   extras           kind 'financiamento' row_id 'emprestimos' 9  → 'principal' (D1/D25:
--                    o cadastro de financiamento aponta para a linha de principal; o
--                    motor desdobra a parcela em juros_fin + principal pelo cronograma)
--   extras           kind 'entrada' row_id 'rec' 1 («Venda Elevações Pélvicas») → FICA
--                    (é entrada de receita, não aporte)
--   extras           kind 'investimento' 3 em 'investimentos' + 6 em 'manut_estrutura' → FICAM
--                    (os 6 são itens miúdos e um reparo elétrico: despesa, não CAPEX — D14)
--   custom_rows (2, ocup) · row_order (8, ocup) · banco_conciliacoes (0) ·
--   finance_ia_sinonimos (0) · resultado_congelado (9, resultado_manual = false,
--   resultado_valor NULL) → nada a fazer.
--
-- ── POR QUE updated_at = now() ───────────────────────────────────────────
--
--   ask.functions.ts usa max(updated_at) de monthly_entries/extras como versão
--   do dado para o cache de respostas do Orion: sem tocar updated_at, respostas
--   calculadas com o motor velho continuariam «válidas».
--
-- ── GUARDAS ──────────────────────────────────────────────────────────────
--
--   monthly_entries tem UNIQUE (unit_id, year, month, row_id): se por acaso já
--   existir 'das' ou 'tarifas_bancarias' no mesmo mês, o UPDATE falha em vez de
--   duplicar — é o comportamento certo (não se sobrescreve dado).
--
-- Reversível: os UPDATEs inversos, com os mesmos WHERE.
-- ════════════════════════════════════════════════════════════════════════

update monthly_entries
   set row_id = 'das', updated_at = now()
 where row_id = 'imposto';

update monthly_entries
   set row_id = 'tarifas_bancarias', updated_at = now()
 where row_id = 'juros';

update extras
   set row_id = 'pessoal', updated_at = now()
 where row_id = 'encargos';

update extras
   set row_id = 'principal', updated_at = now()
 where kind = 'financiamento' and row_id = 'emprestimos';
