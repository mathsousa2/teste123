-- 0149 · Care: nomes corrigidos pela ficha técnica (bíceps, extensora, flexora) — aprovado pelo Gustavo em 02/12/2026.
-- 64 produtos; nome antigo em secondary_name e em care_nome_anterior (reversível). Fora: Technogym MG60. SPLKLC e 624RRX sem qualificador de pernas.
-- JÁ APLICADA no banco em 02/12 (execute_sql). Registro idempotente da tabela de histórico:
set search_path = public, extensions;
create table if not exists public.care_nome_anterior (product_id uuid not null references public.care_products(id) on delete cascade, nome text not null, secondary_name text, trocado_em timestamptz not null default now(), motivo text);
alter table public.care_nome_anterior enable row level security;
revoke all on table public.care_nome_anterior from anon, authenticated;
