-- 0162 · O ID da conta do WhatsApp Business (WABA) do Matheus IV (05/12/2026).
--
-- O painel «Modelos na Meta» lista e manda para aprovação os templates pela
-- API oficial, que pede o ID da WABA. Não é segredo (aparece no Gerenciador
-- do WhatsApp); o token continua só na Vercel.
--
-- Reversível: coluna nova e nula; nada existente muda.

alter table public.assessor_config
  add column if not exists waba_id text;
