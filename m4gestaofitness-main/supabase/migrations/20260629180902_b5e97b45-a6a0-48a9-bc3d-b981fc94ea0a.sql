
-- Slug helper for unit IDs
CREATE OR REPLACE FUNCTION public._slugify_unit(_name text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(
    regexp_replace(
      lower(translate(coalesce(_name,''),
        'ÁÀÂÃÄÅáàâãäåÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
        'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')),
      '[^a-z0-9]+', '-', 'g'),
    '(^-+|-+$)', '', 'g');
$$;

-- CREATE
CREATE OR REPLACE FUNCTION public.admin_create_unit(_name text, _color text)
RETURNS public.units
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  base text;
  candidate text;
  i int := 1;
  next_sort int;
  result public.units;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _name IS NULL OR length(btrim(_name)) = 0 THEN
    RAISE EXCEPTION 'nome é obrigatório';
  END IF;
  IF _color IS NULL OR _color !~ '^#[0-9A-Fa-f]{6}$' THEN
    RAISE EXCEPTION 'cor inválida';
  END IF;
  base := public._slugify_unit(_name);
  IF base = '' THEN base := 'unidade'; END IF;
  candidate := base;
  WHILE EXISTS(SELECT 1 FROM public.units WHERE id = candidate) LOOP
    i := i + 1;
    candidate := base || '-' || i;
  END LOOP;
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO next_sort FROM public.units;
  INSERT INTO public.units (id, name, color, sort_order)
  VALUES (candidate, btrim(_name), _color, next_sort)
  RETURNING * INTO result;
  RETURN result;
END $$;

-- UPDATE
CREATE OR REPLACE FUNCTION public.admin_update_unit(_id text, _name text, _color text)
RETURNS public.units
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result public.units;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _name IS NULL OR length(btrim(_name)) = 0 THEN
    RAISE EXCEPTION 'nome é obrigatório';
  END IF;
  IF _color IS NULL OR _color !~ '^#[0-9A-Fa-f]{6}$' THEN
    RAISE EXCEPTION 'cor inválida';
  END IF;
  UPDATE public.units SET name = btrim(_name), color = _color
   WHERE id = _id
   RETURNING * INTO result;
  IF NOT FOUND THEN RAISE EXCEPTION 'unidade não encontrada'; END IF;
  RETURN result;
END $$;

-- DELETE (cascade-style cleanup)
CREATE OR REPLACE FUNCTION public.admin_delete_unit(_id text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.lease_adjustments
   WHERE extra_id IN (SELECT id FROM public.extras WHERE unit_id = _id);
  DELETE FROM public.extras WHERE unit_id = _id;
  DELETE FROM public.monthly_entries WHERE unit_id = _id;
  DELETE FROM public.user_units WHERE unit_id = _id;
  DELETE FROM public.units WHERE id = _id;
END $$;

REVOKE ALL ON FUNCTION public.admin_create_unit(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_unit(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_unit(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_unit(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_unit(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_unit(text) TO authenticated;
