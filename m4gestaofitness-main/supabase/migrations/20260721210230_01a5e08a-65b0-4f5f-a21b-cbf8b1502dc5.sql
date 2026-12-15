-- Ensure required extensions
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Store shared secret in Vault for the trigger to include in webhook Authorization header
DO $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM vault.secrets WHERE name = 'care_webhook_secret';
  IF v_id IS NULL THEN
    PERFORM vault.create_secret(
      '[segredo redigido]',
      'care_webhook_secret',
      'Shared secret for care webhook triggers to authenticate against /api/public/*'
    );
  ELSE
    UPDATE vault.secrets
       SET secret = '[segredo redigido]'
     WHERE id = v_id;
  END IF;
END $$;

-- Also store the webhook URL in Vault so it isn't hardcoded in function body
DO $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM vault.secrets WHERE name = 'care_webhook_base_url';
  IF v_id IS NULL THEN
    PERFORM vault.create_secret(
      'https://project--1c2e762b-63f1-4805-8381-182789c1c1cb.lovable.app',
      'care_webhook_base_url',
      'Base URL for care webhooks (stable project URL)'
    );
  END IF;
END $$;

-- Idempotency table
CREATE TABLE IF NOT EXISTS public.care_wa_sent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id uuid NOT NULL,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  event_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, event_key)
);

CREATE INDEX IF NOT EXISTS care_wa_sent_machine_idx ON public.care_wa_sent (machine_id);

GRANT ALL ON public.care_wa_sent TO service_role;

ALTER TABLE public.care_wa_sent ENABLE ROW LEVEL SECURITY;

-- No policies for anon/authenticated: service role only.

-- Trigger function: fire webhook when a machine enters status 'parado'
CREATE OR REPLACE FUNCTION public.tg_care_machine_notify_stopped()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
  v_secret text;
  v_base   text;
  v_url    text;
  v_event  text;
BEGIN
  IF NEW.status <> 'parado' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM 'parado' THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'care_webhook_secret' LIMIT 1;
  SELECT decrypted_secret INTO v_base   FROM vault.decrypted_secrets WHERE name = 'care_webhook_base_url' LIMIT 1;
  IF v_secret IS NULL OR v_base IS NULL THEN
    RAISE WARNING 'care webhook secret/url not configured';
    RETURN NEW;
  END IF;

  v_url := v_base || '/api/public/care-notify-machine-stopped';
  v_event := NEW.id::text || ':' || extract(epoch from now())::bigint::text;

  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body := jsonb_build_object(
      'machine_id', NEW.id,
      'event_key',  v_event
    ),
    timeout_milliseconds := 5000
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block the underlying status change
  RAISE WARNING 'tg_care_machine_notify_stopped failed: %', SQLERRM;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_care_machine_notify_stopped_upd ON public.care_machines;
CREATE TRIGGER trg_care_machine_notify_stopped_upd
AFTER UPDATE OF status ON public.care_machines
FOR EACH ROW
WHEN (NEW.status = 'parado' AND OLD.status IS DISTINCT FROM 'parado')
EXECUTE FUNCTION public.tg_care_machine_notify_stopped();

DROP TRIGGER IF EXISTS trg_care_machine_notify_stopped_ins ON public.care_machines;
CREATE TRIGGER trg_care_machine_notify_stopped_ins
AFTER INSERT ON public.care_machines
FOR EACH ROW
WHEN (NEW.status = 'parado')
EXECUTE FUNCTION public.tg_care_machine_notify_stopped();
