-- A ACL da função nova nasceu com o grant implícito de PUBLIC (`=X/postgres`),
-- que alcança anon e authenticated mesmo depois do revoke nominal do 0022.
-- As outras 13 legal_worker_* não têm PUBLIC. Fecha pelo nome PUBLIC também.
revoke execute on function public.legal_worker_gabarito(text) from public;
revoke execute on function public.legal_worker_gabarito(text) from anon, authenticated;
grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;