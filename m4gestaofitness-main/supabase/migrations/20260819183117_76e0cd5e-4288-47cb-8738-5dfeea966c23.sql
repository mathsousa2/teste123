CREATE OR REPLACE FUNCTION public.care_next_machine_seq(p_unit_id uuid)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lock_unit uuid;
  v_max integer;
  v_next integer;
BEGIN
  IF p_unit_id IS NULL THEN
    RAISE EXCEPTION 'unit_id obrigatorio';
  END IF;

  -- Serializa a alocacao por unidade: trava a linha da unidade.
  SELECT id INTO v_lock_unit FROM public.care_units WHERE id = p_unit_id FOR UPDATE;
  IF v_lock_unit IS NULL THEN
    RAISE EXCEPTION 'unidade inexistente';
  END IF;

  SELECT COALESCE(MAX(seq_number), 0) INTO v_max
    FROM public.care_machines WHERE unit_id = p_unit_id;

  INSERT INTO public.care_unit_seq (unit_id, last_seq)
    VALUES (p_unit_id, v_max)
    ON CONFLICT (unit_id) DO NOTHING;

  UPDATE public.care_unit_seq
     SET last_seq = GREATEST(last_seq, v_max) + 1
   WHERE unit_id = p_unit_id
   RETURNING last_seq INTO v_next;

  RETURN v_next;
END $$;

REVOKE ALL ON FUNCTION public.care_next_machine_seq(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.care_next_machine_seq(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.care_next_machine_seq(uuid) TO authenticated;