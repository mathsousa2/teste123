-- ════════════════════════════════════════════════════════════════════════
-- PÓS-RESTORE 02 — as 25 chaves estrangeiras para `auth.users`.
--
-- 🔴 POR QUE ISTO EXISTE, e é a mesma armadilha que o §7 do CLAUDE.md já
--    documentou por outro caminho: `pg_restore --schema=public` NÃO leva
--    objeto de fora do `public`. As tabelas voltam, o dado volta, e as
--    chaves estrangeiras que APONTAM para `auth.users` ficam para trás —
--    caladas. Nenhuma consulta falha; o que falha é a integridade.
--
--    É o irmão do gatilho `on_auth_user_created`, que o §7 manda conferir
--    com «tem de dar 1»: mesma causa, metade diferente do estrago.
--
-- ⚠️ Ver o cabeçalho do `01` para o que esta pasta é. Aplicado em
--    05/09/2026 direto no banco, sem arquivo no repositório.
--    Recuperado em 09/09/2026 de `supabase_migrations.schema_migrations`
--    (versão 20260905014724).
--
-- ⭐ O laço engole `duplicate_object`, então rodar duas vezes é seguro: cada
--    ALTER que já existe é ignorado, e os que faltam entram.
--
-- ⚠️ SÃO 25, E O BANCO MOSTRA 33 — conferido em 09/09/2026, e a diferença
--    não é falta. As outras 8 são INTERNAS do schema `auth`
--    (identities, sessions, mfa_factors, one_time_tokens, oauth_consents,
--    oauth_authorizations, webauthn_challenges, webauthn_credentials): são
--    da Supabase, não nossas, e a Supabase as recria sozinha.
--    33 − 8 = 25. Este arquivo cobre inteiro o que é do `public`.
-- ════════════════════════════════════════════════════════════════════════

do $$
declare d text; ddls text[] := array[
'ALTER TABLE ONLY public.care_access_requests ADD CONSTRAINT care_access_requests_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_device_sync ADD CONSTRAINT care_device_sync_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.care_invites ADD CONSTRAINT care_invites_accepted_user_id_fkey FOREIGN KEY (accepted_user_id) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_invites ADD CONSTRAINT care_invites_authorized_by_fkey FOREIGN KEY (authorized_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_invites ADD CONSTRAINT care_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_products ADD CONSTRAINT care_products_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_tecnico_agenda ADD CONSTRAINT care_tecnico_agenda_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.care_user_roles ADD CONSTRAINT care_user_roles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.care_user_roles ADD CONSTRAINT care_user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.finance_emails ADD CONSTRAINT finance_emails_enviado_por_fkey FOREIGN KEY (enviado_por) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.finance_emails ADD CONSTRAINT finance_emails_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.finance_ia_perguntas ADD CONSTRAINT finance_ia_perguntas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.finance_ia_sinonimos ADD CONSTRAINT finance_ia_sinonimos_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id)',
'ALTER TABLE ONLY public.legal_devolucoes ADD CONSTRAINT legal_devolucoes_devolvido_por_fkey FOREIGN KEY (devolvido_por) REFERENCES auth.users(id)',
'ALTER TABLE ONLY public.legal_devolucoes ADD CONSTRAINT legal_devolucoes_resolvido_por_fkey FOREIGN KEY (resolvido_por) REFERENCES auth.users(id)',
'ALTER TABLE ONLY public.legal_invites ADD CONSTRAINT legal_invites_aceito_por_fkey FOREIGN KEY (aceito_por) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.legal_invites ADD CONSTRAINT legal_invites_cancelado_por_fkey FOREIGN KEY (cancelado_por) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.legal_invites ADD CONSTRAINT legal_invites_convidado_por_fkey FOREIGN KEY (convidado_por) REFERENCES auth.users(id)',
'ALTER TABLE ONLY public.legal_user_roles ADD CONSTRAINT legal_user_roles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.legal_user_roles ADD CONSTRAINT legal_user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.monthly_entries ADD CONSTRAINT monthly_entries_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id)',
'ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL',
'ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE',
'ALTER TABLE ONLY public.user_units ADD CONSTRAINT user_units_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE'
];
begin
  foreach d in array ddls loop
    begin execute d; exception when duplicate_object then null; end;
  end loop;
end $$;
