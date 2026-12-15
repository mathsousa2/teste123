
-- Add parent_id hierarchy to care_muscle_groups
ALTER TABLE public.care_muscle_groups
  ADD COLUMN IF NOT EXISTS parent_id uuid NULL REFERENCES public.care_muscle_groups(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS care_muscle_groups_parent_id_idx ON public.care_muscle_groups(parent_id);

DO $$
DECLARE
  v_pernas uuid;
BEGIN
  SELECT id INTO v_pernas FROM public.care_muscle_groups WHERE name = 'Pernas' LIMIT 1;
  IF v_pernas IS NULL THEN
    INSERT INTO public.care_muscle_groups (name) VALUES ('Pernas') RETURNING id INTO v_pernas;
  END IF;

  -- Panturrilha becomes a subgroup of Pernas
  UPDATE public.care_muscle_groups SET parent_id = v_pernas WHERE name = 'Panturrilha';

  -- Create subgroups (idempotent by name+parent)
  INSERT INTO public.care_muscle_groups (name, parent_id)
  SELECT n, v_pernas FROM (VALUES
    ('Quadríceps'),
    ('Posteriores de coxa'),
    ('Glúteos'),
    ('Adutores/Abdutores')
  ) AS t(n)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.care_muscle_groups g WHERE g.name = t.n AND g.parent_id = v_pernas
  );
END $$;
