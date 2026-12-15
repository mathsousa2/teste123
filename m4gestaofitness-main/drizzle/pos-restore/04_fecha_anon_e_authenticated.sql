-- ════════════════════════════════════════════════════════════════════════
-- PÓS-RESTORE 04 — fecha a porta que o restore escancara.
--
-- 🔴 ESTE É O MAIS IMPORTANTE DOS QUATRO, e o §7 do CLAUDE.md conta por quê:
--
--    Na madrugada de 05/09/2026, o banco restaurado no Supabase de São Paulo
--    deu **135 funções alcançáveis por `anon` e 135 por `authenticated`** —
--    TODAS abertas, inclusive as 15 `legal_worker_*`. E os outros oito eixos
--    de conferência bateram todos: contagem de tabelas, de policies, de
--    funções, os md5. **A estrutura idêntica, e a porta escancarada.**
--
--    Causa: o Supabase tem `ALTER DEFAULT PRIVILEGES … GRANT EXECUTE …
--    TO anon, authenticated` no schema `public`, e o `REVOKE … FROM PUBLIC`
--    que o `pg_dump` escreve NÃO desfaz concessão NOMINAL. É a mesma
--    armadilha do §4.1: `public` é um conceito, `anon` e `authenticated` são
--    papéis com nome.
--
-- ⚠️ E `anon` é o papel de quem NÃO fez login, com chave que vai no pacote do
--    front. Um restore sem este arquivo publica o banco inteiro.
--
-- ⚠️ Aplicado em 05/09/2026 direto no banco, sem arquivo no repositório.
--    Recuperado em 09/09/2026 de `supabase_migrations.schema_migrations`
--    (versão 20260905015006), do texto que foi de fato executado.
--
-- 🔴 A ORDEM IMPORTA: este arquivo cita função por função, com assinatura.
--    Ele só funciona DEPOIS do restore, quando as funções já existem — numa
--    base vazia cada linha falharia. É o oposto do 01, que precisa vir antes
--    de qualquer GRANT ao `worker_banco`.
--
-- ⭐ COMO CONFERIR QUE FUNCIONOU — o eixo do §7, que tem de dar ZERO na
--    coluna das `legal_worker_*` e um número baixo nas outras duas:
--      select count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE')) as anon,
--             count(*) filter (where has_function_privilege('authenticated', p.oid,'EXECUTE')) as auth,
--             count(*) as total
--        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--       where n.nspname='public';
-- ════════════════════════════════════════════════════════════════════════

revoke execute on function banco_pedido_fechar(uuid,text,uuid,text) from anon;
revoke execute on function banco_pedido_expirar() from anon;
revoke execute on function care_process_coverage_by_unit(uuid) from anon;
revoke execute on function care_upcoming_preventivas_by_unit(uuid) from anon;
revoke execute on function has_role(uuid,app_role) from anon;
revoke execute on function care_nunca_feitas_by_unit(uuid) from anon;
revoke execute on function tg_extras_updated_at() from anon;
revoke execute on function admin_delete_unit(text) from anon;
revoke execute on function banco_worker_credenciais(uuid) from anon;
revoke execute on function revoke_user(uuid) from anon;
revoke execute on function approve_user(uuid,app_role) from anon;
revoke execute on function deny_user(uuid,text) from anon;
revoke execute on function change_user_role(uuid,app_role) from anon;
revoke execute on function care_overdue_preventivas_by_tecnico(uuid) from anon;
revoke execute on function care_overdue_preventivas_by_unit(uuid) from anon;
revoke execute on function wipe_finance_data() from anon;
revoke execute on function set_user_units(uuid,text[]) from anon;
revoke execute on function legal_worker_concluir(uuid,boolean,text) from anon;
revoke execute on function legal_worker_fila() from anon;
revoke execute on function legal_worker_pagina(uuid,integer,text) from anon;
revoke execute on function legal_worker_paginas(uuid,integer) from anon;
revoke execute on function can_access_unit(uuid,text) from anon;
revoke execute on function set_user_units(uuid,text[],numeric[]) from anon;
revoke execute on function is_approved(uuid) from anon;
revoke execute on function user_can_see_all_units(uuid) from anon;
revoke execute on function care_is_gestao(uuid) from anon;
revoke execute on function legal_worker_pegar() from anon;
revoke execute on function complete_my_onboarding(text,text) from anon;
revoke execute on function admin_update_user_profile(uuid,text,text) from anon;
revoke execute on function legal_worker_campo(uuid,text,text,numeric,date,uuid,integer,text,text,text,boolean,text) from anon;
revoke execute on function legal_worker_extrair_concluir(uuid,boolean,text) from anon;
revoke execute on function update_my_profile(text,text) from anon;
revoke execute on function legal_worker_texto_da_cadeia(uuid) from anon;
revoke execute on function legal_worker_faixas_aviso(uuid,text) from anon;
revoke execute on function legal_worker_faixas(uuid,jsonb,text) from anon;
revoke execute on function care_email_has_account(text) from anon;
revoke execute on function legal_worker_data_documento(uuid,date,integer,text,text) from anon;
revoke execute on function legal_worker_uso(uuid,text,jsonb) from anon;
revoke execute on function handle_new_user() from anon;
revoke execute on function admin_update_unit(text,text,text) from anon;
revoke execute on function admin_create_unit(text,text) from anon;
revoke execute on function legal_worker_extrair_pegar() from anon;
revoke execute on function care_refresh_preventiva_notifs(uuid) from anon;
revoke execute on function legal_worker_perfil(text) from anon;
revoke execute on function legal_worker_gabarito(text) from anon;
revoke execute on function care_machine_fully_interdicted(uuid) from anon;
revoke execute on function care_recompute_machine_status(uuid) from anon;
revoke execute on function care_update_maintenance_rule(uuid,integer,integer,text,text,integer) from anon;
revoke execute on function care_accept_invites_for_user(uuid,text) from anon;
revoke execute on function approve_user_with_units(uuid,app_role,text[]) from anon;
revoke execute on function care_mark_invite_sent(uuid) from anon;
revoke execute on function care_is_admin_or_gg(uuid) from anon;
revoke execute on function care_can_access_unit(uuid,uuid) from anon;
revoke execute on function care_can_manage_unit(uuid,uuid) from anon;
revoke execute on function care_applicable_maintenance(uuid) from anon;
revoke execute on function care_next_machine_seq(uuid) from anon;
revoke execute on function evo_secret_key(text) from anon;
revoke execute on function banco_hash_dedupe(date,text,numeric,text,text,text,integer) from anon;
revoke execute on function approve_user_with_units(uuid,app_role,text[],numeric[]) from anon;
revoke execute on function evo_save_credential(text,text,text,integer) from anon;
revoke execute on function banco_ingerir(uuid,text,jsonb) from anon;
revoke execute on function banco_worker_autorizado() from anon;
revoke execute on function banco_worker_contas() from anon;
revoke execute on function banco_worker_execucao_abrir(uuid,date,date) from anon;
revoke execute on function banco_worker_execucao_fechar(uuid,text,integer,integer,integer,text) from anon;
revoke execute on function banco_worker_diagnostico() from anon;
revoke execute on function banco_worker_certificado(uuid,date) from anon;
revoke execute on function care_is_membro(uuid) from anon;
revoke execute on function banco_pedido_criar(uuid,date,date) from anon;
revoke execute on function banco_meses_carregados(uuid) from anon;
revoke execute on function banco_pedido_pegar() from anon;

-- ⚠️ A SEGUNDA METADE, e ela é a que quase passou batido. O eixo do §7 media
--    só `anon` até 05/09 — e `anon` é quem NÃO fez login. Quem entra no M4 é
--    `authenticated`. Função aberta só a `authenticated` dava ZERO na medição
--    antiga e era alcançável por qualquer um dos 16 usuários.
revoke execute on function tg_extras_updated_at() from authenticated;
revoke execute on function banco_worker_credenciais(uuid) from authenticated;
revoke execute on function legal_worker_concluir(uuid,boolean,text) from authenticated;
revoke execute on function legal_worker_fila() from authenticated;
revoke execute on function legal_worker_pagina(uuid,integer,text) from authenticated;
revoke execute on function legal_worker_paginas(uuid,integer) from authenticated;
revoke execute on function legal_worker_pegar() from authenticated;
revoke execute on function legal_worker_campo(uuid,text,text,numeric,date,uuid,integer,text,text,text,boolean,text) from authenticated;
revoke execute on function legal_worker_extrair_concluir(uuid,boolean,text) from authenticated;
revoke execute on function legal_worker_texto_da_cadeia(uuid) from authenticated;
revoke execute on function legal_worker_faixas_aviso(uuid,text) from authenticated;
revoke execute on function legal_worker_faixas(uuid,jsonb,text) from authenticated;
revoke execute on function care_email_has_account(text) from authenticated;
revoke execute on function legal_worker_data_documento(uuid,date,integer,text,text) from authenticated;
revoke execute on function legal_worker_uso(uuid,text,jsonb) from authenticated;
revoke execute on function handle_new_user() from authenticated;
revoke execute on function legal_worker_extrair_pegar() from authenticated;
revoke execute on function legal_worker_perfil(text) from authenticated;
revoke execute on function legal_worker_gabarito(text) from authenticated;
revoke execute on function care_update_maintenance_rule(uuid,integer,integer,text,text,integer) from authenticated;
revoke execute on function care_accept_invites_for_user(uuid,text) from authenticated;

-- ⚠️ `evo_secret_key` NÃO é revogada de `authenticated`, e é de propósito
--    (§7, «as portas do vault»): ela é chamada por PESSOA logada em dez
--    pontos de `evo.functions.ts`, e se defende com `has_role` NO CORPO.
--    Revogar aqui derruba a integração com o EVO. Não «uniformize».
