ALTER TABLE public.care_user_roles ADD COLUMN IF NOT EXISTS area text NOT NULL DEFAULT 'equipamentos';
UPDATE public.care_user_roles SET area = 'equipamentos' WHERE area IS NULL;
ALTER TABLE public.care_user_roles DROP CONSTRAINT IF EXISTS care_user_roles_area_check;
ALTER TABLE public.care_user_roles ADD CONSTRAINT care_user_roles_area_check CHECK (area IN ('equipamentos','estrutura','ambas'));