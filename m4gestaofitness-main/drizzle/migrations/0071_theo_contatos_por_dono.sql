-- ════════════════════════════════════════════════════════════════════════
-- 0071 — Théo: sai a unicidade antiga de `assessor_externos` (só telefone).
--
-- 🔴 APLICAR SÓ DEPOIS DO MERGE do ramo `theo-contatos` (banco.md §4.3): até
-- lá, o código no ar grava contato com `onConflict: telefone`, que precisa
-- desta constraint. Depois do merge, a unicidade é (criado_por, telefone)
-- (0069): a mesma pessoa de fora pode estar na agenda de contatos de mais de
-- uma pessoa do M4.
--
-- Reversível enquanto nenhum telefone se repetir entre donos: `add constraint
-- assessor_externos_telefone_key unique (telefone)`.
-- ════════════════════════════════════════════════════════════════════════

alter table public.assessor_externos drop constraint if exists assessor_externos_telefone_key;
