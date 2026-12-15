ALTER TABLE public.rescisao_itens
  ADD COLUMN IF NOT EXISTS row_id text NOT NULL DEFAULT 'rescisoes';

CREATE INDEX IF NOT EXISTS rescisao_itens_unit_year_month_row_idx
  ON public.rescisao_itens (unit_id, year, month, row_id);