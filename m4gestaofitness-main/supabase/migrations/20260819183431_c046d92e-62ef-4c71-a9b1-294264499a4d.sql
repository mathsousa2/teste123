CREATE OR REPLACE FUNCTION public.care_next_machine_seq(p_unit_id uuid)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lock_unit uuid;
  v_next integer;
BEGIN
  IF p_unit_id IS NULL THEN
    RAISE EXCEPTION 'unit_id obrigatorio';
  END IF;

  SELECT id INTO v_lock_unit FROM public.care_units WHERE id = p_unit_id FOR UPDATE;
  IF v_lock_unit IS NULL THEN
    RAISE EXCEPTION 'unidade inexistente';
  END IF;

  -- Verdade unica: o maior numero realmente gravado na unidade.
  SELECT COALESCE(MAX(seq_number), 0) + 1 INTO v_next
    FROM public.care_machines WHERE unit_id = p_unit_id;

  INSERT INTO public.care_unit_seq (unit_id, last_seq) VALUES (p_unit_id, v_next)
    ON CONFLICT (unit_id) DO UPDATE SET last_seq = EXCLUDED.last_seq;

  RETURN v_next;
END $$;

REVOKE ALL ON FUNCTION public.care_next_machine_seq(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.care_next_machine_seq(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.care_next_machine_seq(uuid) TO authenticated;