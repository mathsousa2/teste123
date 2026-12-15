-- Toda função criada em `public` neste projeto nasce com EXECUTE para `anon` e
-- `authenticated` (ALTER DEFAULT PRIVILEGES do Supabase). Um `revoke from
-- public` não alcança papel nomeado — tem de ser pelo nome.
--
-- Nenhuma função `legal_worker_*` é chamada pelo aplicativo: quem chama é o
-- worker da Fly, por Postgres direto, como `worker_banco`. Conferido com
-- varredura no repositório: zero `.rpc('legal_worker...')` em src/.

revoke execute on function
  public.legal_worker_data_documento(uuid, date, integer, text, text)
  from anon, authenticated;

revoke execute on function
  public.legal_worker_uso(uuid, text, jsonb)
  from anon, authenticated;
