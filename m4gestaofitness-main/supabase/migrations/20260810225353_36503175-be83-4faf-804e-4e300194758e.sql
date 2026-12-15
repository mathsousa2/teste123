ALTER TABLE public.financiamentos ADD COLUMN IF NOT EXISTS label text;

UPDATE public.financiamentos
SET label = btrim(substring(notes from 'ROTULO:\s*([^.]+)'))
WHERE (label IS NULL OR btrim(label) = '')
  AND notes IS NOT NULL
  AND notes ~ 'ROTULO:';