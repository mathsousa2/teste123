-- ════════════════════════════════════════════════════════════════════════
-- PÓS-RESTORE 05 — o gatilho que cria a linha em `profiles`.
--
-- 🔴 A QUINTA COISA QUE O RESTORE PERDE, e a única que ficou anos sem
--    arquivo. Ver o cabeçalho do `01` para o que esta pasta é.
--
--    O gatilho mora em `auth`. A função que ele chama mora em `public`.
--    `pg_restore --schema=public` traz **metade**: a função vem, o gatilho
--    não. E nada dá erro.
--
-- ⚠️ O ESTRAGO É SILENCIOSO E ATRASADO. Sem o gatilho, quem se cadastrar não
--    ganha linha em `profiles`. Não quebra na hora do restore, não quebra no
--    dia seguinte: quebra no PRÓXIMO usuário que entrar — e para ele, sem
--    erro na tela. O §7 previu isto por escrito em 05/09/2026 e confirmou em
--    06/09; virou eixo de conferência («tem de dar 1») e nunca virou arquivo.
--    Este é o arquivo.
--
-- ⭐ POR QUE ELE VEM DEPOIS DO 04, e não antes: `handle_new_user()` precisa
--    existir para o `EXECUTE FUNCTION` resolver. Ela vem no restore do
--    `public`, então a ordem restore → 01..04 → 05 funciona; numa base vazia
--    nada disto roda.
--
-- ⚠️ Recuperado em 09/09/2026 do `pg_get_triggerdef` do próprio banco, onde a
--    conferência do §7 devolvia 1. Não é reconstrução de memória.
--
-- 🔴 E ESTE ARQUIVO NÃO EXISTIA EM 05/09: os outros quatro são recuperação do
--    que foi feito; este é o buraco que ninguém tinha tapado. Se você está
--    lendo isto durante um restore de verdade, ele é o que salva o cadastro.
-- ════════════════════════════════════════════════════════════════════════

-- Idempotente: `drop ... if exists` antes, para poder rodar duas vezes.
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ⭐ A conferência, que é o eixo do §7 e tem de devolver 1:
--    select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
--      join pg_namespace n on n.oid=c.relnamespace
--     where n.nspname='auth' and c.relname='users' and not t.tgisinternal;
