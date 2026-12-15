CREATE OR REPLACE FUNCTION public.approve_user_with_units(target uuid, _role app_role, _unit_ids text[], _pcts numeric[] DEFAULT NULL::numeric[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  i int;
  pct numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _role <> 'admin'::public.app_role AND (_unit_ids IS NULL OR array_length(_unit_ids, 1) IS NULL) THEN
    RAISE EXCEPTION 'É necessário selecionar pelo menos uma unidade';
  END IF;

  UPDATE public.profiles
    SET status='approved', approved_at=now(), approved_by=auth.uid(), denial_reason=NULL,
        archived_at=NULL
    WHERE id=target;

  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);

  DELETE FROM public.user_units WHERE user_id=target;
  IF _unit_ids IS NOT NULL THEN
    FOR i IN 1..array_length(_unit_ids, 1) LOOP
      pct := 0;
      IF _pcts IS NOT NULL AND array_length(_pcts, 1) >= i AND _pcts[i] IS NOT NULL THEN
        pct := GREATEST(0, LEAST(100, _pcts[i]));
      END IF;
      INSERT INTO public.user_units (user_id, unit_id, participation_pct, created_by)
      VALUES (target, _unit_ids[i], pct, auth.uid())
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.approve_user_with_units(target uuid, _role app_role, _unit_ids text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.approve_user_with_units(target, _role, _unit_ids, NULL::numeric[]);
END $function$;

CREATE OR REPLACE FUNCTION public.approve_user(target uuid, _role app_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.profiles
    SET status='approved', approved_at=now(), approved_by=auth.uid(), denial_reason=NULL,
        archived_at=NULL
    WHERE id=target;
  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);
END $function$;

CREATE OR REPLACE FUNCTION public.change_user_role(target uuid, _role app_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  DELETE FROM public.user_roles WHERE user_id=target;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, _role);
  UPDATE public.profiles SET archived_at=NULL WHERE id=target AND archived_at IS NOT NULL;
END $function$;

CREATE OR REPLACE FUNCTION public.set_user_units(target uuid, _unit_ids text[], _pcts numeric[] DEFAULT NULL::numeric[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  i int;
  pct numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.user_units WHERE user_id=target;
  IF _unit_ids IS NOT NULL THEN
    FOR i IN 1..array_length(_unit_ids, 1) LOOP
      pct := 0;
      IF _pcts IS NOT NULL AND array_length(_pcts, 1) >= i AND _pcts[i] IS NOT NULL THEN
        pct := GREATEST(0, LEAST(100, _pcts[i]));
      END IF;
      INSERT INTO public.user_units (user_id, unit_id, participation_pct, created_by)
      VALUES (target, _unit_ids[i], pct, auth.uid())
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
  IF _unit_ids IS NOT NULL AND array_length(_unit_ids, 1) IS NOT NULL THEN
    UPDATE public.profiles SET archived_at=NULL WHERE id=target AND archived_at IS NOT NULL;
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.set_user_units(target uuid, _unit_ids text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.set_user_units(target, _unit_ids, NULL::numeric[]);
END $function$;