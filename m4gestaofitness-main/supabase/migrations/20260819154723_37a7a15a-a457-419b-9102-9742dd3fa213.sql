REVOKE EXECUTE ON FUNCTION public.care_applicable_maintenance(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.care_process_coverage_by_unit(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.care_applicable_maintenance(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.care_process_coverage_by_unit(uuid) TO authenticated;