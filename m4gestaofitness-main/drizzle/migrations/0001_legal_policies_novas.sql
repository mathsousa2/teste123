create or replace function public.legal_pode_conferir(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid,
         array['admin','diretor','gerente_geral']::public.legal_role[])
  )
$$;

create policy legal_contratos_ler on public.legal_contratos
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), unit_id));

create policy legal_contratos_criar on public.legal_contratos
  for insert to authenticated
  with check (public.legal_pode_escrever(auth.uid(), unit_id));

create policy legal_contratos_editar on public.legal_contratos
  for update to authenticated
  using      (public.legal_pode_escrever(auth.uid(), unit_id))
  with check (public.legal_pode_escrever(auth.uid(), unit_id));

create policy legal_contratos_apagar on public.legal_contratos
  for delete to authenticated
  using (public.legal_direcao(auth.uid()));

create policy legal_documentos_ler on public.legal_documentos
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_documentos_criar on public.legal_documentos
  for insert to authenticated
  with check (public.legal_pode_escrever(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_documentos_editar on public.legal_documentos
  for update to authenticated
  using      (public.legal_pode_escrever(auth.uid(), public.legal_unidade_do_contrato(contrato_id)))
  with check (public.legal_pode_escrever(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_documentos_apagar on public.legal_documentos
  for delete to authenticated
  using (public.legal_direcao(auth.uid()));

create policy legal_paginas_ler on public.legal_paginas
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), public.legal_unidade_do_documento(documento_id)));

create policy legal_campos_ler on public.legal_campos
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_campos_conferir on public.legal_campos
  for update to authenticated
  using      (public.legal_pode_conferir(auth.uid(), public.legal_unidade_do_contrato(contrato_id)))
  with check (public.legal_pode_conferir(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_faixas_ler on public.legal_faixas
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_faixas_conferir on public.legal_faixas
  for update to authenticated
  using      (public.legal_pode_conferir(auth.uid(), public.legal_unidade_do_contrato(contrato_id)))
  with check (public.legal_pode_conferir(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

create policy legal_correcoes_ler on public.legal_correcoes
  for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), unit_id));

create policy legal_correcoes_lancar on public.legal_correcoes
  for insert to authenticated
  with check (public.legal_direcao(auth.uid()));

create policy legal_correcoes_desfazer on public.legal_correcoes
  for update to authenticated
  using      (public.legal_direcao(auth.uid()))
  with check (public.legal_direcao(auth.uid()));

create policy legal_ia_uso_ler on public.legal_ia_uso
  for select to authenticated
  using (public.legal_direcao(auth.uid()));