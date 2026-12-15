CREATE OR REPLACE FUNCTION public.wipe_unit_finance(p_unit_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_unit_id IS NULL OR length(btrim(p_unit_id)) = 0 THEN
    RAISE EXCEPTION 'unit_id obrigatório';
  END IF;
  DELETE FROM public.lease_adjustments
   WHERE extra_id IN (SELECT id FROM public.extras WHERE unit_id = p_unit_id);
  DELETE FROM public.extras WHERE unit_id = p_unit_id;
  DELETE FROM public.monthly_entries WHERE unit_id = p_unit_id;
  DELETE FROM public.resultado_congelado WHERE unit_id = p_unit_id;
END;
$$;

REVOKE ALL ON FUNCTION public.wipe_unit_finance(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wipe_unit_finance(text) TO authenticated;