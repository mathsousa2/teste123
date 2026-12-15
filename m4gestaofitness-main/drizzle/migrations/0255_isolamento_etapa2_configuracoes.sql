-- 0255 · Isolamento etapa 2, parte 2b: Configurações. As regras de LEITURA das tabelas de configuração da unidade,
-- das marcas, do inventário e das pessoas passam de «admin da M4» para «admin deste cliente» (D-32: Diretor do
-- cliente, ou o suporte da M4 liberado — D-33/D-34). As escritas já são só pelo servidor (que passa a conferir o
-- cliente no mesmo commit do código). Catálogos comuns (tipos de área/espaço, catálogo de marcas, categorias,
-- empresas jurídicas) continuam: escrita só do admin da M4. Só troca regras e cria 2 funções; nada é apagado.

-- Os clientes que EU administro (para as telas filtrarem). Sem parâmetro: não dá para perguntar sobre outra pessoa.
create or replace function public.m4_meus_clientes_admin()
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(e.id order by e.id), '{}') from public.m4_empresas e where public.m4_admin_cliente(auth.uid(), e.id)
$$;
revoke execute on function public.m4_meus_clientes_admin() from public, anon;
grant execute on function public.m4_meus_clientes_admin() to authenticated, service_role;

-- Admin do cliente dono desta unidade.
create or replace function public.m4_admin_da_unidade(_uid uuid, _unidade uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_unidades u where u.id = _unidade and public.m4_admin_cliente(_uid, u.empresa_id))
$$;
revoke execute on function public.m4_admin_da_unidade(uuid, uuid) from public, anon;
grant execute on function public.m4_admin_da_unidade(uuid, uuid) to authenticated, service_role;

drop policy if exists m4_unidade_agregadores_ler on public.m4_unidade_agregadores;
create policy m4_unidade_agregadores_ler on public.m4_unidade_agregadores for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_agregadores_historico_ler on public.m4_unidade_agregadores_historico;
create policy m4_unidade_agregadores_historico_ler on public.m4_unidade_agregadores_historico for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_andares_ler on public.m4_unidade_andares;
create policy m4_unidade_andares_ler on public.m4_unidade_andares for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_area_formas_ler on public.m4_unidade_area_formas;
create policy m4_unidade_area_formas_ler on public.m4_unidade_area_formas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_areas_ler on public.m4_unidade_areas;
create policy m4_unidade_areas_ler on public.m4_unidade_areas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_contas_ler on public.m4_unidade_contas;
create policy m4_unidade_contas_ler on public.m4_unidade_contas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_contratos_ler on public.m4_unidade_contratos;
create policy m4_unidade_contratos_ler on public.m4_unidade_contratos for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_elevadores_ler on public.m4_unidade_elevadores;
create policy m4_unidade_elevadores_ler on public.m4_unidade_elevadores for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_escadas_ler on public.m4_unidade_escadas;
create policy m4_unidade_escadas_ler on public.m4_unidade_escadas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_horario_versoes_ler on public.m4_unidade_horario_versoes;
create policy m4_unidade_horario_versoes_ler on public.m4_unidade_horario_versoes for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_mezaninos_ler on public.m4_unidade_mezaninos;
create policy m4_unidade_mezaninos_ler on public.m4_unidade_mezaninos for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_plantas_le on public.m4_unidade_plantas;
create policy m4_unidade_plantas_le on public.m4_unidade_plantas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));
drop policy if exists m4_unidade_sistemas_ler on public.m4_unidade_sistemas;
create policy m4_unidade_sistemas_ler on public.m4_unidade_sistemas for select to authenticated using (public.m4_admin_da_unidade(auth.uid(), unidade_id));

drop policy if exists m4_unidade_horarios_ler on public.m4_unidade_horarios;
create policy m4_unidade_horarios_ler on public.m4_unidade_horarios for select to authenticated
  using (exists (select 1 from public.m4_unidade_horario_versoes v where v.id = versao_id and public.m4_admin_da_unidade(auth.uid(), v.unidade_id)));

drop policy if exists m4_area_espacos_ler on public.m4_area_espacos;
create policy m4_area_espacos_ler on public.m4_area_espacos for select to authenticated
  using (exists (select 1 from public.m4_unidade_areas a where a.id = area_id and public.m4_admin_da_unidade(auth.uid(), a.unidade_id)));

drop policy if exists m4_inventario_conjuntos_ler on public.m4_inventario_conjuntos;
create policy m4_inventario_conjuntos_ler on public.m4_inventario_conjuntos for select to authenticated
  using (public.m4_admin_cliente(auth.uid(), coalesce(empresa_id, (select u.empresa_id from public.m4_unidades u where u.id = unidade_id))));

drop policy if exists m4_inventario_contagens_ler on public.m4_inventario_contagens;
create policy m4_inventario_contagens_ler on public.m4_inventario_contagens for select to authenticated
  using (exists (select 1 from public.m4_inventario_conjuntos c where c.id = conjunto_id
                  and public.m4_admin_cliente(auth.uid(), coalesce(c.empresa_id, (select u.empresa_id from public.m4_unidades u where u.id = c.unidade_id)))));

-- Marca: quem é do cliente vê a ficha da marca dele (o gerente lê o manual); escrever é pelo servidor.
drop policy if exists m4_marcas_ler on public.m4_marcas;
create policy m4_marcas_ler on public.m4_marcas for select to authenticated using (public.m4_mesmo_cliente(auth.uid(), empresa_id));

-- Pessoas: cada um vê o seu; o admin do cliente vê as do cliente dele.
drop policy if exists m4_atuacoes_ler on public.m4_atuacoes;
create policy m4_atuacoes_ler on public.m4_atuacoes for select to authenticated
  using (user_id = auth.uid() or public.m4_admin_cliente(auth.uid(), empresa_id));
drop policy if exists m4_atuacao_modulos_ler on public.m4_atuacao_modulos;
create policy m4_atuacao_modulos_ler on public.m4_atuacao_modulos for select to authenticated
  using (exists (select 1 from public.m4_atuacoes a where a.id = atuacao_id and (a.user_id = auth.uid() or public.m4_admin_cliente(auth.uid(), a.empresa_id))));
drop policy if exists m4_atuacao_unidades_ler on public.m4_atuacao_unidades;
create policy m4_atuacao_unidades_ler on public.m4_atuacao_unidades for select to authenticated
  using (exists (select 1 from public.m4_atuacoes a where a.id = atuacao_id and (a.user_id = auth.uid() or public.m4_admin_cliente(auth.uid(), a.empresa_id))));
drop policy if exists m4_vinculos_ler on public.m4_vinculos;
create policy m4_vinculos_ler on public.m4_vinculos for select to authenticated
  using (user_id = auth.uid() or public.m4_admin_cliente(auth.uid(), empresa_id));
drop policy if exists m4_cadastros_ler on public.m4_cadastros;
create policy m4_cadastros_ler on public.m4_cadastros for select to authenticated
  using (public.m4_admin_cliente(auth.uid(), coalesce(empresa_id, contratante_empresa_id)));

