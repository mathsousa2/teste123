
-- 1) care_notifications: updated_at + unique partial index for the resumo card
ALTER TABLE public.care_notifications
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS care_notif_preventiva_resumo_uniq
  ON public.care_notifications (user_id, unit_id)
  WHERE type = 'preventiva_resumo';

-- 2) Motor: vencidas por unidade (fonte única — reproduz a regra do PreventivaView)
CREATE OR REPLACE FUNCTION public.care_overdue_preventivas_by_unit(p_unit_id uuid)
RETURNS TABLE(machine_id uuid, product_name text, seq_number integer, rule_key text, days integer, limite_days integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH applicable AS (
    SELECT m.id AS machine_id, p.name AS product_name, m.seq_number, rk.rule_key
    FROM public.care_machines m
    JOIN public.care_products p ON p.id = m.product_id
    CROSS JOIN LATERAL (
      SELECT 'guias'::text AS rule_key
        WHERE p.sector = 'musculacao'
          AND (
            p.load_type IN ('bateria','bateria_anilheiro')
            OR (p.load_type = 'anilheiro' AND COALESCE(p.tem_guias,false))
          )
      UNION ALL
      SELECT 'engraxamento'
        WHERE p.sector = 'musculacao' AND COALESCE(p.tem_engraxamento,false)
      UNION ALL
      SELECT 'esteira_preventiva'
        WHERE p.sector = 'cardio' AND p.cardio_tipo = 'esteira'
      UNION ALL
      SELECT 'esteira_profunda'
        WHERE p.sector = 'cardio' AND p.cardio_tipo = 'esteira'
    ) rk
    WHERE m.unit_id = p_unit_id
      AND m.approved_at IS NOT NULL
  ),
  last_events AS (
    SELECT a.machine_id, a.product_name, a.seq_number, a.rule_key,
           (SELECT max(e.done_at) FROM public.care_maintenance_events e
             WHERE e.machine_id = a.machine_id AND e.rule_key = a.rule_key) AS last_done
      FROM applicable a
  )
  SELECT le.machine_id,
         le.product_name,
         le.seq_number,
         le.rule_key,
         FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int AS days,
         r.limite_days
    FROM last_events le
    JOIN public.care_maintenance_rules r ON r.key = le.rule_key
   WHERE le.last_done IS NOT NULL
     AND FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int > r.limite_days;
$$;

CREATE OR REPLACE FUNCTION public.care_overdue_preventivas_by_tecnico(p_user_id uuid)
RETURNS TABLE(unit_id uuid, machine_id uuid, product_name text, seq_number integer, rule_key text, days integer, limite_days integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.unit_id, o.machine_id, o.product_name, o.seq_number, o.rule_key, o.days, o.limite_days
    FROM (SELECT DISTINCT unit_id FROM public.care_tecnico_agenda WHERE user_id = p_user_id) a
    CROSS JOIN LATERAL public.care_overdue_preventivas_by_unit(a.unit_id) o;
$$;

-- 3) Refresh: upsert único por (user, unidade) type='preventiva_resumo'
CREATE OR REPLACE FUNCTION public.care_refresh_preventiva_notifs(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u record;
  total int;
  new_title text;
  new_body text;
  existing_id uuid;
  existing_title text;
  existing_read timestamptz;
  prev_total int;
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;

  FOR u IN SELECT DISTINCT unit_id FROM public.care_tecnico_agenda WHERE user_id = p_user_id LOOP
    -- máquinas distintas com pelo menos uma rotina vencida
    WITH per_machine AS (
      SELECT machine_id,
             max(product_name) AS product_name,
             max(seq_number)   AS seq_number,
             max(days)         AS days
        FROM public.care_overdue_preventivas_by_unit(u.unit_id)
       GROUP BY machine_id
    )
    SELECT count(*) INTO total FROM per_machine;

    IF total IS NULL OR total = 0 THEN
      DELETE FROM public.care_notifications
       WHERE user_id = p_user_id AND unit_id = u.unit_id AND type = 'preventiva_resumo';
      CONTINUE;
    END IF;

    -- corpo curto: top 3 por dias, + "+N"
    SELECT string_agg(
             product_name ||
             CASE WHEN seq_number IS NOT NULL
                  THEN ' ' || lpad(seq_number::text, 2, '0')
                  ELSE '' END,
             ', ' ORDER BY days DESC
           )
      INTO new_body
      FROM (
        SELECT product_name, seq_number, days
          FROM (
            SELECT machine_id,
                   max(product_name) AS product_name,
                   max(seq_number)   AS seq_number,
                   max(days)         AS days
              FROM public.care_overdue_preventivas_by_unit(u.unit_id)
             GROUP BY machine_id
          ) x
         ORDER BY days DESC
         LIMIT 3
      ) t;
    IF total > 3 THEN new_body := new_body || ', +' || (total - 3); END IF;

    new_title := total || ' preventiva' || CASE WHEN total = 1 THEN '' ELSE 's' END
                 || ' vencida' || CASE WHEN total = 1 THEN '' ELSE 's' END;

    SELECT id, title, read_at INTO existing_id, existing_title, existing_read
      FROM public.care_notifications
     WHERE user_id = p_user_id AND unit_id = u.unit_id AND type = 'preventiva_resumo'
     LIMIT 1;

    IF existing_id IS NULL THEN
      INSERT INTO public.care_notifications (user_id, type, title, body, unit_id, updated_at)
      VALUES (p_user_id, 'preventiva_resumo', new_title, new_body, u.unit_id, now());
    ELSE
      BEGIN
        prev_total := (regexp_match(existing_title, '^(\d+)'))[1]::int;
      EXCEPTION WHEN OTHERS THEN
        prev_total := NULL;
      END;

      UPDATE public.care_notifications
         SET title = new_title,
             body  = new_body,
             updated_at = now(),
             read_at = CASE WHEN prev_total IS NOT NULL AND total > prev_total THEN NULL ELSE read_at END
       WHERE id = existing_id;
    END IF;
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.care_overdue_preventivas_by_unit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.care_overdue_preventivas_by_tecnico(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.care_refresh_preventiva_notifs(uuid) TO authenticated;
