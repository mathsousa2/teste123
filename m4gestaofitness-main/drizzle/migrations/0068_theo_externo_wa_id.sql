-- ════════════════════════════════════════════════════════════════════════
-- 0068 — Théo: o `wa_id` de quem é de fora do M4.
--
-- O mesmo cuidado de `assessor_numeros.wa_id` (0061): celular brasileiro
-- antigo chega sem o nono dígito no `from` da Meta, e é para esse id que se
-- responde. Gravado quando a pessoa toca no link do convite; o link da
-- reunião, 30 min antes, vai para ele.
--
-- 🔴 Só ACRESCENTA (banco.md §4.3). Reversível: `drop column` depois do merge.
-- ════════════════════════════════════════════════════════════════════════

alter table public.assessor_externos
  add column if not exists wa_id text;
