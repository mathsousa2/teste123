ALTER TABLE public.extras DROP CONSTRAINT IF EXISTS extras_kind_check;
ALTER TABLE public.extras ADD CONSTRAINT extras_kind_check
  CHECK (kind = ANY (ARRAY['locacao','investimento','financiamento','despesa','entrada']::text[]));