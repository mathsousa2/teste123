-- ════════════════════════════════════════════════════════════════════════
-- PÓS-RESTORE 03 — os três baldes do storage e as políticas deles.
--
-- 🔴 MESMA CAUSA DO 02: `storage` é outro schema, e o restore do `public`
--    não o leva. Sem este arquivo, um banco reconstruído sobe com o app
--    inteiro funcionando e SEM LUGAR PARA GUARDAR ARQUIVO — foto do Care,
--    documento de financiamento, contrato do Legal.
--
-- ⚠️ E o pior caso não é o balde faltar: é o balde existir SEM POLÍTICA.
--    `storage.objects` tem RLS ligado pela Supabase, então balde sem policy
--    não deixa ninguém ler nem escrever — falha silenciosa, na cara de quem
--    tenta subir um PDF.
--
-- ⚠️ Ver o cabeçalho do `01` para o que esta pasta é. Aplicado em
--    05/09/2026 direto no banco, sem arquivo no repositório.
--    Recuperado em 09/09/2026 de `supabase_migrations.schema_migrations`
--    (versão 20260905014748).
--
-- ⭐ Idempotente: `on conflict do nothing` nos baldes, `drop policy if exists`
--    antes de cada `create policy`.
-- ════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('care-photos','care-photos',false,20971520,'{image/*}'::text[]),
 ('financiamentos','financiamentos',false,null,null),
 ('legal-contratos','legal-contratos',false,104857600,'{application/pdf,image/jpeg,image/png}'::text[])
on conflict (id) do nothing;

drop policy if exists "care-photos read"   on storage.objects;
drop policy if exists "care-photos insert" on storage.objects;
drop policy if exists "care-photos update" on storage.objects;
drop policy if exists "care-photos delete" on storage.objects;
drop policy if exists "fin docs select"    on storage.objects;
drop policy if exists "fin docs insert"    on storage.objects;
drop policy if exists "fin docs update"    on storage.objects;
drop policy if exists "fin docs delete"    on storage.objects;
drop policy if exists legal_bucket_admin   on storage.objects;

create policy "care-photos read" on storage.objects for SELECT to authenticated
using (((bucket_id = 'care-photos'::text) AND (((storage.foldername(name))[1] = ANY (ARRAY['products'::text, 'produtos'::text, 'bts'::text])) OR care_is_membro(auth.uid()))));

create policy "care-photos insert" on storage.objects for INSERT to authenticated
with check (((bucket_id = 'care-photos'::text) AND
CASE (storage.foldername(name))[1]
    WHEN 'products'::text THEN care_can_edit_catalog(auth.uid())
    WHEN 'produtos'::text THEN care_can_edit_catalog(auth.uid())
    WHEN 'bts'::text THEN is_approved(auth.uid())
    ELSE care_is_membro(auth.uid())
END));

create policy "care-photos update" on storage.objects for UPDATE to authenticated
using (((bucket_id = 'care-photos'::text) AND ((owner = auth.uid()) OR care_is_gestao(auth.uid()))))
with check (((bucket_id = 'care-photos'::text) AND ((owner = auth.uid()) OR care_is_gestao(auth.uid()))));

create policy "care-photos delete" on storage.objects for DELETE to authenticated
using (((bucket_id = 'care-photos'::text) AND ((owner = auth.uid()) OR care_is_gestao(auth.uid()))));

create policy "fin docs select" on storage.objects for SELECT to authenticated
using (((bucket_id = 'financiamentos'::text) AND is_approved(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), (storage.foldername(name))[1])))));

create policy "fin docs insert" on storage.objects for INSERT to authenticated
with check (((bucket_id = 'financiamentos'::text) AND is_approved(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), (storage.foldername(name))[1])))));

create policy "fin docs update" on storage.objects for UPDATE to authenticated
using (((bucket_id = 'financiamentos'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) AND can_access_unit(auth.uid(), (storage.foldername(name))[1])))
with check (((bucket_id = 'financiamentos'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) AND can_access_unit(auth.uid(), (storage.foldername(name))[1])));

create policy "fin docs delete" on storage.objects for DELETE to authenticated
using (((bucket_id = 'financiamentos'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) AND can_access_unit(auth.uid(), (storage.foldername(name))[1])));

create policy legal_bucket_admin on storage.objects for ALL to authenticated
using (((bucket_id = 'legal-contratos'::text) AND is_approved(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role)))
with check (((bucket_id = 'legal-contratos'::text) AND is_approved(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role)));
