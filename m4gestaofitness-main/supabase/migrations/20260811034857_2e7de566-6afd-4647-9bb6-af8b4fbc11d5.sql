CREATE TABLE public.finance_emails (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tipo text NOT NULL,
  destinatario_email text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  unit_id text REFERENCES public.units(id) ON DELETE SET NULL,
  ano integer,
  mes integer,
  assunto text NOT NULL,
  status text NOT NULL DEFAULT 'enviado',
  resend_id text,
  erro text,
  enviado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.finance_emails TO authenticated;
GRANT ALL ON public.finance_emails TO service_role;

ALTER TABLE public.finance_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "finance_emails_select_admin"
  ON public.finance_emails FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX finance_emails_idem_idx
  ON public.finance_emails (tipo, unit_id, ano, mes, destinatario_email);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS finance_email_mensal boolean NOT NULL DEFAULT true;