-- 0261 · Isolamento etapa 2, parte 2g: pessoas e arquivos. Três lugares ainda deixavam o admin GLOBAL da M4 ver
-- dado de qualquer cliente:
--   • profiles (nome, e-mail, telefone de cada pessoa): agora cada um vê o seu; o admin do cliente vê quem ATUA nesse
--     cliente; quem ainda não atua em cliente nenhum (cadastro pendente) fica com a plataforma (admin do cliente «m4»).
--   • bucket financiamentos (documentos dos financiamentos, pasta = código da unidade): o admin passa a precisar
--     do acesso à unidade, como o gerente já precisava (can_access_unit já confere o cliente).
--   • bucket legal-contratos (PDFs do Acordo, pasta = id do contrato): o admin só no cliente dono do contrato.
-- Nada é apagado; só regras.

-- A conferência roda com o banco inteiro (security definer): sob a RLS de quem pergunta, as atuações de outro
-- cliente somem e a pessoa pareceria «pendente» (medido no banco de teste em 14/12).
create or replace function public.m4_pode_ver_pessoa(_uid uuid, _pessoa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select _uid = _pessoa
      or exists (select 1 from public.m4_atuacoes a where a.user_id = _pessoa and public.m4_admin_cliente(_uid, a.empresa_id))
      or (public.m4_admin_cliente(_uid, 'm4') and not exists (select 1 from public.m4_atuacoes a where a.user_id = _pessoa))
$$;
revoke execute on function public.m4_pode_ver_pessoa(uuid, uuid) from public, anon;
grant execute on function public.m4_pode_ver_pessoa(uuid, uuid) to authenticated, service_role;

drop policy if exists profile_self_read on public.profiles;
create policy profile_self_read on public.profiles for select to authenticated
  using (public.m4_pode_ver_pessoa(auth.uid(), id));

drop policy if exists "fin docs select" on storage.objects;
create policy "fin docs select" on storage.objects for select
  using (bucket_id = 'financiamentos' and public.is_approved(auth.uid())
         and (public.has_role(auth.uid(), 'admin'::app_role) or public.has_role(auth.uid(), 'manager'::app_role))
         and public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));
drop policy if exists "fin docs insert" on storage.objects;
create policy "fin docs insert" on storage.objects for insert
  with check (bucket_id = 'financiamentos' and public.is_approved(auth.uid())
         and (public.has_role(auth.uid(), 'admin'::app_role) or public.has_role(auth.uid(), 'manager'::app_role))
         and public.can_access_unit(auth.uid(), (storage.foldername(name))[1]));

drop policy if exists legal_bucket_admin on storage.objects;
create policy legal_bucket_admin on storage.objects for all
  using (bucket_id = 'legal-contratos' and public.is_approved(auth.uid()) and public.has_role(auth.uid(), 'admin'::app_role)
         and exists (select 1 from public.legal_contratos c
                      where c.id::text = (storage.foldername(name))[1] and public.m4_admin_do_codigo_unidade(auth.uid(), c.unit_id)))
  with check (bucket_id = 'legal-contratos' and public.is_approved(auth.uid()) and public.has_role(auth.uid(), 'admin'::app_role)
         and exists (select 1 from public.legal_contratos c
                      where c.id::text = (storage.foldername(name))[1] and public.m4_admin_do_codigo_unidade(auth.uid(), c.unit_id)));
