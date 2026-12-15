ALTER TABLE public.financiamentos
  ADD COLUMN IF NOT EXISTS capitalizacao_valor numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS capitalizacao_notas text NULL;