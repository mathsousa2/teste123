alter table public.care_invites
  add column if not exists sent_at        timestamptz,
  add column if not exists resend_id      text,
  add column if not exists send_error     text,
  add column if not exists status_entrega text,
  add column if not exists entrega_em     timestamptz,
  add column if not exists entrega_motivo text;

create index if not exists care_invites_resend_id_idx on public.care_invites(resend_id);

CREATE OR REPLACE FUNCTION public.tg_care_finalize_invite()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  inv record;
  u uuid;
  usr record;
BEGIN
  SELECT email_confirmed_at, last_sign_in_at, encrypted_password
    INTO usr FROM auth.users WHERE id = NEW.id;

  IF usr.email_confirmed_at IS NULL
     AND usr.last_sign_in_at IS NULL
     AND coalesce(usr.encrypted_password, '') = ''
  THEN
    -- conta criada apenas para gerar o link do convite: ninguém aceitou nada ainda.
    -- O papel entra no login real, via care_accept_invites_for_user.
    RETURN NEW;
  END IF;

  FOR inv IN
    SELECT * FROM public.care_invites
     WHERE lower(email) = lower(NEW.email)
       AND status = 'sent'
  LOOP
    IF inv.role = 'gerente_geral' THEN
      INSERT INTO public.care_user_roles (user_id, role, unit_id, created_by)
      VALUES (NEW.id, 'gerente_geral', NULL, inv.invited_by)
      ON CONFLICT DO NOTHING;
    ELSE
      FOREACH u IN ARRAY inv.unit_ids LOOP
        INSERT INTO public.care_user_roles (user_id, role, unit_id, created_by)
        VALUES (NEW.id, inv.role, u, inv.invited_by)
        ON CONFLICT DO NOTHING;
      END LOOP;
    END IF;
    UPDATE public.care_invites
       SET status='accepted', accepted_user_id=NEW.id, accepted_at=now()
     WHERE id = inv.id;
  END LOOP;
  RETURN NEW;
END $function$;

-- autoriza sem marcar enviado; o 'sent' passa a ser responsabilidade do care_mark_invite_sent
CREATE OR REPLACE FUNCTION public.care_authorize_invite_only(_invite_id uuid)
 RETURNS care_invites
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.care_invites;
BEGIN
  IF NOT public.care_is_admin_or_gg(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.care_invites
     SET authorized_by = auth.uid(), authorized_at = now()
   WHERE id = _invite_id AND status='pending_auth'
   RETURNING * INTO r;
  IF r IS NULL THEN RAISE EXCEPTION 'convite não encontrado'; END IF;
  RETURN r;
END $function$;