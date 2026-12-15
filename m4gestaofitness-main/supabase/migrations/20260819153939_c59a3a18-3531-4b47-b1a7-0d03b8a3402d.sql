CREATE OR REPLACE FUNCTION public.care_applicable_maintenance(p_unit_id uuid)
RETURNS TABLE(machine_id uuid, product_name text, seq_number integer, rule_key text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
    -- engraxamento: informacao da MAQUINA (nao herda do produto)
    SELECT 'engraxamento'
      WHERE p.sector = 'musculacao' AND m.tem_engraxamento IS TRUE
    UNION ALL
    SELECT 'esteira_preventiva'
      WHERE p.sector = 'cardio' AND p.cardio_tipo = 'esteira'
    UNION ALL
    SELECT 'esteira_profunda'
      WHERE p.sector = 'cardio' AND p.cardio_tipo = 'esteira'
  ) rk
  WHERE m.unit_id = p_unit_id
    AND m.approved_at IS NOT NULL;
$function$;

GRANT EXECUTE ON FUNCTION public.care_applicable_maintenance(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.care_overdue_preventivas_by_unit(p_unit_id uuid)
RETURNS TABLE(machine_id uuid, product_name text, seq_number integer, rule_key text, days integer, limite_days integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH applicable AS (
    SELECT a.machine_id, a.product_name, a.seq_number, a.rule_key
      FROM public.care_applicable_maintenance(p_unit_id) a
  ),
  last_events AS (
    SELECT a.machine_id, a.product_name, a.seq_number, a.rule_key,
           (SELECT max(e.done_at) FROM public.care_maintenance_events e
             WHERE e.machine_id = a.machine_id AND e.rule_key = a.rule_key) AS last_done
      FROM applicable a
  )
  SELECT le.machine_id, le.product_name, le.seq_number, le.rule_key,
         FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int AS days,
         r.limite_days
    FROM last_events le
    JOIN public.care_maintenance_rules r ON r.key = le.rule_key
   WHERE le.last_done IS NOT NULL
     AND FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int > r.limite_days;
$function$;

CREATE OR REPLACE FUNCTION public.care_upcoming_preventivas_by_unit(p_unit_id uuid)
RETURNS TABLE(machine_id uuid, product_name text, seq_number integer, rule_key text, days integer, ideal_days integer, dias_para_prazo integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH applicable AS (
    SELECT a.machine_id, a.product_name, a.seq_number, a.rule_key
      FROM public.care_applicable_maintenance(p_unit_id) a
  ),
  last_events AS (
    SELECT a.machine_id, a.product_name, a.seq_number, a.rule_key,
           (SELECT max(e.done_at) FROM public.care_maintenance_events e
             WHERE e.machine_id = a.machine_id AND e.rule_key = a.rule_key) AS last_done
      FROM applicable a
  )
  SELECT le.machine_id, le.product_name, le.seq_number, le.rule_key,
         FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int AS days,
         r.ideal_days,
         (r.ideal_days - FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int) AS dias_para_prazo
    FROM last_events le
    JOIN public.care_maintenance_rules r ON r.key = le.rule_key
   WHERE le.last_done IS NOT NULL
     AND FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int <= r.ideal_days
     AND FLOOR(EXTRACT(EPOCH FROM (now() - le.last_done)) / 86400)::int >= (r.ideal_days - r.aviso_days);
$function$;

CREATE OR REPLACE FUNCTION public.care_process_coverage_by_unit(p_unit_id uuid)
RETURNS TABLE(scope text, rule_key text, machines integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT 'rule'::text AS scope, r.key AS rule_key, COUNT(DISTINCT a.machine_id)::int AS machines
    FROM public.care_maintenance_rules r
    LEFT JOIN public.care_applicable_maintenance(p_unit_id) a ON a.rule_key = r.key
   GROUP BY r.key
  UNION ALL
  SELECT 'universo', 'musculacao',
         (SELECT COUNT(*)::int FROM public.care_machines m
            JOIN public.care_products p ON p.id = m.product_id
           WHERE m.unit_id = p_unit_id AND m.approved_at IS NOT NULL
             AND p.sector = 'musculacao')
  UNION ALL
  SELECT 'universo', 'esteira',
         (SELECT COUNT(*)::int FROM public.care_machines m
            JOIN public.care_products p ON p.id = m.product_id
           WHERE m.unit_id = p_unit_id AND m.approved_at IS NOT NULL
             AND p.sector = 'cardio' AND p.cardio_tipo = 'esteira');
$function$;

GRANT EXECUTE ON FUNCTION public.care_process_coverage_by_unit(uuid) TO authenticated;