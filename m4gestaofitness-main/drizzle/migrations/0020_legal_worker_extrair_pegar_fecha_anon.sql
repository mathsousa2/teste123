-- Toda função criada no schema `public` deste projeto nasce com EXECUTE para
-- `anon` e `authenticated`, por ALTER DEFAULT PRIVILEGES do Supabase. Um
-- `revoke from public` não alcança papel nomeado: tem de ser pelo nome.
-- Esta função é SECURITY DEFINER e ESCREVE (marca a cadeia como 'rodando'):
-- a fila da extração não é de usuário de navegador.
revoke execute on function public.legal_worker_extrair_pegar() from anon, authenticated;
