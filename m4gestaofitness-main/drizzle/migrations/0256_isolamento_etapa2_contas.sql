-- 0256 · Isolamento etapa 2, parte 2c: Contas. O admin da M4 deixa de passar em toda unidade do Contas:
-- can_access_unit (44 regras) passa a deixar passar o admin do CLIENTE dono da unidade (Diretor, ou o suporte
-- liberado — D-32/D-33/D-34), e as regras «só admin da M4» de banco, congelados, e-mails do Contas e EVO passam a
-- conferir a unidade/cliente. Mesma assinatura (create or replace preserva a ACL). Nada é apagado.

create or replace function public.can_access_unit(_user_id uuid, _unit_id text)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.m4_unidades u
                  where u.legal_unit_id = _unit_id and public.m4_admin_cliente(_user_id, u.empresa_id))
      or exists (select 1 from public.user_units where user_id = _user_id and unit_id = _unit_id)
      or exists (select 1 from public.m4_unidades u
                  where u.legal_unit_id = _unit_id
                    and public.m4_pode(_user_id, array['contas'], array['ver','editar'], null, u.id))
$function$;

-- Conta bancária → unidade oficial (para saldos, transações, pedidos).
create or replace function public.m4_admin_da_conta_banco(_uid uuid, _conta uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.banco_contas c where c.id = _conta and public.m4_admin_da_unidade(_uid, c.m4_unidade_id))
$$;
revoke execute on function public.m4_admin_da_conta_banco(uuid, uuid) from public, anon;
grant execute on function public.m4_admin_da_conta_banco(uuid, uuid) to authenticated, service_role;

drop policy if exists "banco_conciliacoes_admin_le" on public.banco_conciliacoes;
create policy "banco_conciliacoes_admin_le" on public.banco_conciliacoes for select to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "banco_contas_admin_le" on public.banco_contas;
create policy "banco_contas_admin_le" on public.banco_contas for select to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "banco_conexoes_admin_le" on public.banco_conexoes;
create policy "banco_conexoes_admin_le" on public.banco_conexoes for select to authenticated
  using (public.m4_admin_cliente(auth.uid(), empresa_id));
drop policy if exists "banco_conexoes_admin_atualiza_validade" on public.banco_conexoes;
create policy "banco_conexoes_admin_atualiza_validade" on public.banco_conexoes for update to authenticated
  using (public.m4_admin_cliente(auth.uid(), empresa_id))
  with check (public.m4_admin_cliente(auth.uid(), empresa_id));
drop policy if exists "banco_contrapartes_admin_le" on public.banco_contrapartes;
create policy "banco_contrapartes_admin_le" on public.banco_contrapartes for select to authenticated
  using (public.m4_admin_cliente(auth.uid(), coalesce(empresa_id, 'm4')));
drop policy if exists "banco_contrapartes_admin_escreve" on public.banco_contrapartes;
create policy "banco_contrapartes_admin_escreve" on public.banco_contrapartes for all to authenticated
  using (public.m4_admin_cliente(auth.uid(), coalesce(empresa_id, 'm4')))
  with check (public.m4_admin_cliente(auth.uid(), coalesce(empresa_id, 'm4')));
drop policy if exists "banco_saldos_admin_le" on public.banco_saldos;
create policy "banco_saldos_admin_le" on public.banco_saldos for select to authenticated
  using (public.m4_admin_da_conta_banco(auth.uid(), conta_id));
drop policy if exists "banco_transacoes_admin_le" on public.banco_transacoes;
create policy "banco_transacoes_admin_le" on public.banco_transacoes for select to authenticated
  using (public.m4_admin_da_conta_banco(auth.uid(), conta_id));
drop policy if exists "banco_sync_pedidos_admin_le" on public.banco_sync_pedidos;
create policy "banco_sync_pedidos_admin_le" on public.banco_sync_pedidos for select to authenticated
  using (public.m4_admin_da_conta_banco(auth.uid(), conta_id));
drop policy if exists "banco_sync_execucoes_admin_le" on public.banco_sync_execucoes;
create policy "banco_sync_execucoes_admin_le" on public.banco_sync_execucoes for select to authenticated
  using (exists (select 1 from public.banco_conexoes x where x.id = conexao_id and public.m4_admin_cliente(auth.uid(), x.empresa_id)));
drop policy if exists "congelamento_contratos_admin" on public.congelamento_contratos;
create policy "congelamento_contratos_admin" on public.congelamento_contratos for all to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "divida_congelada_admin" on public.divida_congelada;
create policy "divida_congelada_admin" on public.divida_congelada for all to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "resultado_congelado_delete_admin" on public.resultado_congelado;
create policy "resultado_congelado_delete_admin" on public.resultado_congelado for delete to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "resultado_congelado_insert_admin" on public.resultado_congelado;
create policy "resultado_congelado_insert_admin" on public.resultado_congelado for insert to authenticated
  with check (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "resultado_congelado_update_admin" on public.resultado_congelado;
create policy "resultado_congelado_update_admin" on public.resultado_congelado for update to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "finance_emails_select_admin" on public.finance_emails;
create policy "finance_emails_select_admin" on public.finance_emails for select to authenticated
  using (public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "own questions select" on public.finance_ia_perguntas;
create policy "own questions select" on public.finance_ia_perguntas for select to authenticated
  using (auth.uid() = user_id or exists (select 1 from public.m4_atuacoes a where a.user_id = finance_ia_perguntas.user_id and public.m4_admin_cliente(auth.uid(), a.empresa_id)));
drop policy if exists "admin manages evo_checkin_dump" on public.evo_checkin_dump;
create policy "admin manages evo_checkin_dump" on public.evo_checkin_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_dump admin" on public.evo_deposit_dump;
create policy "evo_dump admin" on public.evo_deposit_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_dump_runs admin" on public.evo_dump_runs;
create policy "evo_dump_runs admin" on public.evo_dump_runs for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_plano_dump admin" on public.evo_plano_dump;
create policy "evo_plano_dump admin" on public.evo_plano_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_sales_dump admin" on public.evo_sales_dump;
create policy "evo_sales_dump admin" on public.evo_sales_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_venda_dump admin" on public.evo_venda_dump;
create policy "evo_venda_dump admin" on public.evo_venda_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_venda_item_dump admin" on public.evo_venda_item_dump;
create policy "evo_venda_item_dump admin" on public.evo_venda_item_dump for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_cred admin write" on public.evo_credentials;
create policy "evo_cred admin write" on public.evo_credentials for all to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id))
  with check (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
drop policy if exists "evo_cred admin read" on public.evo_credentials;
create policy "evo_cred admin read" on public.evo_credentials for select to authenticated
  using (public.is_approved(auth.uid()) and public.m4_admin_da_unidade(auth.uid(), m4_unidade_id));
