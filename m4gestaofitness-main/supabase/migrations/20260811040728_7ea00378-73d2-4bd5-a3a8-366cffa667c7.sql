ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS origem text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_origem_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_origem_check CHECK (origem IS NULL OR origem IN ('finance','care'));

UPDATE public.profiles p
SET origem = CASE
  WHEN EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id)
    OR EXISTS (SELECT 1 FROM public.user_units uu WHERE uu.user_id = p.id)
  THEN 'finance'
  WHEN EXISTS (SELECT 1 FROM public.care_invites ci WHERE ci.accepted_user_id = p.id)
    OR EXISTS (SELECT 1 FROM public.care_user_roles cr WHERE cr.user_id = p.id)
  THEN 'care'
  ELSE 'finance'
END
WHERE p.origem IS NULL;