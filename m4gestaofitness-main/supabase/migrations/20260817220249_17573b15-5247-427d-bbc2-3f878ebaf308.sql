ALTER TABLE public.financiamento_planos
  ADD COLUMN IF NOT EXISTS reinvestir_capitalizacao boolean NOT NULL DEFAULT true;

UPDATE public.financiamento_planos SET reinvestir_capitalizacao = reinvestir;