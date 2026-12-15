CREATE OR REPLACE FUNCTION public.update_my_profile(_display_name text, _gender text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF _display_name IS NULL OR length(btrim(_display_name)) = 0 THEN
    RAISE EXCEPTION 'nome é obrigatório';
  END IF;
  IF _gender NOT IN ('masculino','feminino') THEN
    RAISE EXCEPTION 'gênero inválido';
  END IF;
  UPDATE public.profiles
     SET display_name = btrim(_display_name),
         gender = _gender
   WHERE id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_my_profile(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_user_profile(target uuid, _display_name text, _gender text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _display_name IS NULL OR length(btrim(_display_name)) = 0 THEN
    RAISE EXCEPTION 'nome é obrigatório';
  END IF;
  IF _gender NOT IN ('masculino','feminino') THEN
    RAISE EXCEPTION 'gênero inválido';
  END IF;
  UPDATE public.profiles
     SET display_name = btrim(_display_name),
         gender = _gender
   WHERE id = target;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_update_user_profile(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user_profile(uuid, text, text) TO authenticated;