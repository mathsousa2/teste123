-- Retomada idempotente da importação do EVO.
-- Um recebível por unidade em cada dump: repetir uma continuação passa a
-- sobrescrever as mesmas linhas (upsert no app) em vez de duplicá-las.
CREATE UNIQUE INDEX IF NOT EXISTS evo_deposit_dump_unit_receivable_uk
  ON public.evo_deposit_dump (unit_id, id_receivable);

CREATE UNIQUE INDEX IF NOT EXISTS evo_sales_dump_unit_receivable_uk
  ON public.evo_sales_dump (unit_id, id_receivable);