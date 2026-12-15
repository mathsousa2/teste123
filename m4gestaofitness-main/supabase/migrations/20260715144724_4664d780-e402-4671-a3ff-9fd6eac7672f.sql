ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS archived_at timestamptz;
UPDATE public.profiles
   SET archived_at = now()
 WHERE email IS DISTINCT FROM 'medeirosmoreiragustavo@gmail.com'
   AND archived_at IS NULL;