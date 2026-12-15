ALTER TABLE public.finance_emails
  ADD COLUMN IF NOT EXISTS status_entrega text,
  ADD COLUMN IF NOT EXISTS entrega_em timestamptz,
  ADD COLUMN IF NOT EXISTS entrega_motivo text;

CREATE INDEX IF NOT EXISTS finance_emails_resend_id_idx ON public.finance_emails (resend_id);
CREATE INDEX IF NOT EXISTS finance_emails_dest_tipo_idx ON public.finance_emails (destinatario_email, tipo, created_at DESC);