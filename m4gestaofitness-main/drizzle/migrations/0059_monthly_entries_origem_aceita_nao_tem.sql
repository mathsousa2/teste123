-- ════════════════════════════════════════════════════════════════════════
-- 0059 — `monthly_entries.origem` passa a aceitar 'nao_tem'.
--
-- A leva 2b da DRE por natureza (15/09/2026) grava o «não tem» de uma linha
-- como `value = 0` com `origem = 'nao_tem'` — §3 do CLAUDE.md: «não sei» ≠
-- «não há», e um zero sozinho não distingue os dois. O brief dizia «sem DDL»;
-- estava errado: o banco recusa.
--
-- ── O QUE HÁ NO BANCO (medido em 15/09/2026, só SELECT) ─────────────────
--
--   pg_constraint em public.monthly_entries:
--     monthly_entries_origem_valida
--       CHECK (origem IS NULL OR origem = ANY (ARRAY['manual','evo','evo_ajustado']))
--
--   Essa constraint NÃO está em nenhum dos três livros — `grep origem_valida`
--   em drizzle/migrations, supabase/migrations e scripts = zero;
--   supabase_migrations.schema_migrations com '%origem_valida%' = zero. Nasceu
--   fora de migration, na era do Lovable (as colunas origem/origem_ref/
--   valor_origem/ajuste_motivo já existiam em 02/09 — registro 2026-09-02_0015),
--   e veio no pg_restore de 08/09. Dívida registrada aqui; esta migration a
--   traz para o livro.
--
--   monthly_entries: 66 linhas, todas com origem NULL (14/09) — a validação da
--   constraint nova é imediata; nada a corrigir no dado.
--
-- ── O QUE MUDA ───────────────────────────────────────────────────────────
--
--   Só a lista de valores aceites: entra 'nao_tem'. Nenhuma linha é tocada.
--   CHECK constraint não tem ACL: DROP + ADD não apaga permissão nenhuma.
--
-- Reversível: voltar à lista de três valores — mas só depois de não haver
-- linha com origem = 'nao_tem' (`select count(*) from monthly_entries where
-- origem = 'nao_tem'`), senão o ADD CONSTRAINT falha na validação.
-- ════════════════════════════════════════════════════════════════════════

alter table public.monthly_entries
  drop constraint if exists monthly_entries_origem_valida;

alter table public.monthly_entries
  add constraint monthly_entries_origem_valida
  check (origem is null or origem in ('manual', 'evo', 'evo_ajustado', 'nao_tem'));
