
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('masculino','feminino')),
  ADD COLUMN IF NOT EXISTS onboarded_at timestamptz;

-- mark existing users as already onboarded
UPDATE public.profiles SET onboarded_at = COALESCE(onboarded_at, now());
