
-- Add onboarded boolean (kept in sync with onboarded_at) and backfill
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarded boolean NOT NULL DEFAULT false;

UPDATE public.profiles SET onboarded = true WHERE onboarded_at IS NOT NULL OR onboarded = false;
-- Safety net: ensure every pre-existing user is marked onboarded
UPDATE public.profiles SET onboarded = true, onboarded_at = COALESCE(onboarded_at, now());

-- SECURITY DEFINER RPC: user updates own name + gender and marks onboarded
CREATE OR REPLACE FUNCTION public.complete_my_onboarding(_display_name text, _gender text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  IF _display_name IS NULL OR length(btrim(_display_name)) = 0 THEN
    RAISE EXCEPTION 'nome é obrigatório';
  END IF;
  IF _gender NOT IN ('masculino','feminino') THEN
    RAISE EXCEPTION 'gênero inválido';
  END IF;

  UPDATE public.profiles
     SET display_name = btrim(_display_name),
         gender = _gender,
         onboarded = true,
         onboarded_at = COALESCE(onboarded_at, now())
   WHERE id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.complete_my_onboarding(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_my_onboarding(text, text) TO authenticated;
