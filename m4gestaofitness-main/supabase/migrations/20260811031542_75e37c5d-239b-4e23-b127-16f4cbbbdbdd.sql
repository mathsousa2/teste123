CREATE TABLE public.finance_ia_perguntas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  unit_id UUID NULL,
  pergunta TEXT NOT NULL,
  ferramenta TEXT NULL,
  argumentos JSONB NULL,
  ok BOOLEAN NOT NULL DEFAULT false,
  erro TEXT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX finance_ia_perguntas_user_created_idx ON public.finance_ia_perguntas (user_id, created_at DESC);

GRANT SELECT, INSERT ON public.finance_ia_perguntas TO authenticated;
GRANT ALL ON public.finance_ia_perguntas TO service_role;

ALTER TABLE public.finance_ia_perguntas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own questions select" ON public.finance_ia_perguntas
FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "own questions insert" ON public.finance_ia_perguntas
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);