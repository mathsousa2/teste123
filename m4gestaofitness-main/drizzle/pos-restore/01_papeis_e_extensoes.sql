-- ════════════════════════════════════════════════════════════════════════
-- PÓS-RESTORE 01 — os papéis e as extensões.
--
-- 🔴 O QUE ESTA PASTA É, e o que ela NÃO é.
--
--    Ela NÃO é um caminho de reconstrução. Medido em 09/09/2026: nenhuma
--    das tabelas centrais — `profiles`, `user_roles`, `units`, `extras`,
--    `monthly_entries`, `banco_contas`, `care_machines` — é criada por
--    migration nenhuma, e `drizzle/schema.ts` está vazio. As 41 migrations
--    são um histórico INCREMENTAL sobre uma base que só existe como
--    backup. Nunca houve `create` do zero, e isso não quebrou em 05/09:
--    sempre foi assim.
--
-- ⭐ ENTÃO ESTA PASTA É A LISTA DO QUE FAZER DEPOIS DE RESTAURAR. São as
--    quatro coisas que um `pg_restore --schema=public` perde, porque moram
--    FORA do `public`: papéis (nenhum schema), chaves para `auth.users`,
--    baldes do `storage`, e as concessões nominais que o dump não desfaz.
--    É literalmente o que foi feito em 05/09/2026, na mudança do Lovable
--    Cloud para o Supabase de São Paulo.
--
-- 🔴 E ISSO FICOU SÓ NO BANCO ATÉ HOJE. Os quatro foram aplicados direto,
--    sem arquivo no repositório; recuperados em 09/09/2026 de
--    `supabase_migrations.schema_migrations`, do texto que foi executado.
--    Este é a versão 20260905012002.
--
-- ⚠️ POR QUE NÃO ENTRAM NO `_journal.json`: o livro-caixa do drizzle
--    registra o que o drizzle aplicou, e isto não foi. Escrever a linha lá
--    diria uma coisa falsa sobre quem fez o quê — e o §4.3 do CLAUDE.md já
--    conta duas vezes em que o livro desencontrado custou caro.
--
-- ⭐ ESTE É O PRIMEIRO DOS QUATRO, e a ordem dele não é arbitrária: o dump
--    traz 28 GRANTs para `worker_banco` e funções com
--    `session_user = 'worker_banco'` no corpo. Sem o papel, elas falham.
--    Se o restore for aplicar GRANTs, este arquivo roda ANTES dele.
-- ════════════════════════════════════════════════════════════════════════

-- Os dois papeis que nenhum pg_dump traz e sem os quais as 769 permissoes falham.
-- worker_banco: 28 GRANTs dependem dele, e ha funcoes com session_user = 'worker_banco' no corpo.
-- sandbox_exec: papel do Lovable Cloud, citado em 121 linhas do dump.
do $$
begin
  if not exists (select 1 from pg_roles where rolname='worker_banco') then
    create role worker_banco nologin;   -- senha entra depois, junto com o fly secrets set
  end if;
  if not exists (select 1 from pg_roles where rolname='sandbox_exec') then
    create role sandbox_exec nologin;
  end if;
end $$;

grant usage on schema public to worker_banco, sandbox_exec;

-- As extensoes que o dump usa
create extension if not exists pgcrypto       with schema extensions;
create extension if not exists pg_net         with schema extensions;
create extension if not exists supabase_vault with schema vault;
