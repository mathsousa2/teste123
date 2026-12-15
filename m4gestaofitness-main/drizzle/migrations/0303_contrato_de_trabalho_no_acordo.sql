-- 0303 · Equipe × Acordo: o contrato de trabalho ligado ao vínculo (proposta de 14/12, PDF «Equipe × Acordo»).
-- (1) legal_contratos.vinculo_id: o contrato do Acordo sabe de qual vínculo (pessoa × empresa) é. Um aberto por vínculo.
-- (2) m4_abrir_contrato_trabalho: CLT e jovem aprendiz → modelo CLT; estágio → modelo de estágio; outros tipos (PJ…) não
--     abrem (D-95, pergunta 2). Nasce SEM ficha: no Acordo a ficha é o que se lê do papel; o cadastro entra como
--     «esperado» (função 4). Situação: «aguardando_assinatura» (admissão) ou «aguardando_anexo» (quem já trabalhava).
--     O robô de leitura só pega contrato com documento anexado, então o contrato vazio fica parado em segurança.
-- (3) Gatilhos no vínculo: abre ao nascer o vínculo; arquiva (nada se apaga) quando o vínculo é desligado.
-- (4) m4_esperado_contrato_trabalho: os valores que o contrato DEVE ter, tirados do Equipe — a contraparte da conferência.
-- Só acrescenta; nenhum contrato existente muda (0 contratos trabalhistas no banco em 14/12).

alter table public.legal_contratos add column if not exists vinculo_id uuid references public.m4_vinculos(id);
create unique index if not exists legal_contratos_um_por_vinculo
  on public.legal_contratos (vinculo_id) where vinculo_id is not null and status <> 'arquivado';

create or replace function public.m4_abrir_contrato_trabalho(_vinculo uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v record; _perfil text; _id uuid;
begin
  select vv.id, vv.tipo_vinculo, vv.origem, vv.criado_por, vv.contratante_unidade_id, u.legal_unit_id, e.nome
    into v
    from m4_vinculos vv
    join m4_unidades u on u.id = vv.contratante_unidade_id
    left join entidades_juridicas e on e.id = vv.parte_id
   where vv.id = _vinculo;
  if v.id is null or v.legal_unit_id is null then return null; end if;
  _perfil := case v.tipo_vinculo when 'clt' then 'trabalhista_clt' when 'jovem_aprendiz' then 'trabalhista_clt'
                                 when 'estagio' then 'trabalhista_estagio' else null end;
  if _perfil is null then return null; end if;
  select id into _id from legal_contratos where vinculo_id = _vinculo and status <> 'arquivado';
  if _id is not null then return _id; end if;
  insert into legal_contratos (unit_id, m4_unidade_id, perfil, titulo, status, vinculo_id, created_by)
  values (v.legal_unit_id, v.contratante_unidade_id, _perfil,
          'Contrato de trabalho — ' || coalesce(v.nome, 'colaborador'),
          case when v.origem = 'cadastro_existente' then 'aguardando_anexo' else 'aguardando_assinatura' end,
          _vinculo, v.criado_por)
  returning id into _id;
  return _id;
end $$;
revoke execute on function public.m4_abrir_contrato_trabalho(uuid) from public, anon, authenticated;
grant execute on function public.m4_abrir_contrato_trabalho(uuid) to service_role;

create or replace function public.m4_vinculos_contrato_trabalho() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' then
    perform public.m4_abrir_contrato_trabalho(new.id);
  elsif new.situacao = 'desligado' and old.situacao is distinct from 'desligado' then
    update legal_contratos set status = 'arquivado', updated_at = now()
     where vinculo_id = new.id and status <> 'arquivado';
  end if;
  return new;
end $$;
revoke execute on function public.m4_vinculos_contrato_trabalho() from public, anon, authenticated;
drop trigger if exists m4_vinculos_contrato_trabalho on public.m4_vinculos;
create trigger m4_vinculos_contrato_trabalho after insert or update of situacao on public.m4_vinculos
  for each row execute function public.m4_vinculos_contrato_trabalho();

create or replace function public.m4_esperado_contrato_trabalho(_vinculo uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v record; p record; r record; j record; emp record; _cref text; _ctps text; _dias int;
begin
  if not public.m4_pode_ver_vinculo(auth.uid(), _vinculo) and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Sem permissão para ver este colaborador.';
  end if;
  select vv.*, e.nome, e.cpf, ct.nome as cargo_nome into v
    from m4_vinculos vv left join entidades_juridicas e on e.id = vv.parte_id
    left join m4_cargos_trabalho ct on ct.id = vv.cargo_trabalho_id where vv.id = _vinculo;
  if v.id is null then return null; end if;
  select * into p from m4_pessoas where parte_id = v.parte_id;
  select * into r from m4_vinculo_remuneracoes where vinculo_id = _vinculo and desde <= current_date order by desde desc, criado_em desc limit 1;
  if r.id is null then select * into r from m4_vinculo_remuneracoes where vinculo_id = _vinculo order by desde, criado_em limit 1; end if;
  select * into j from m4_vinculo_jornadas where vinculo_id = _vinculo and desde <= current_date order by desde desc, criado_em desc limit 1;
  if j.id is null then select * into j from m4_vinculo_jornadas where vinculo_id = _vinculo order by desde, criado_em limit 1; end if;
  select razao_social, nome, cnpj into emp from entidades_juridicas where id = v.contratante_entidade_id;
  select concat_ws(' ', numero, uf) into _cref from m4_pessoa_documentos where parte_id = v.parte_id and tipo = 'cref' order by criado_em desc limit 1;
  _ctps := nullif(concat_ws(' / ', p.ctps_numero, p.ctps_serie), '');
  _dias := case when v.experiencia_ate is not null and v.desde is not null then (v.experiencia_ate - v.desde) + 1 end;
  return jsonb_strip_nulls(jsonb_build_object(
    'pessoa_nome', v.nome, 'pessoa_cpf', v.cpf, 'ctps_serie', _ctps, 'pis', p.pis, 'cargo', v.cargo_nome,
    'salario', coalesce(r.salario, r.valor_hora),
    'unidade_salario', case when r.salario is not null then 'mês' when r.valor_hora is not null then 'hora' end,
    'data_inicio', v.desde, 'prazo_dias', _dias, 'termino_previsto', v.experiencia_ate,
    'jornada_expediente', nullif(concat_ws(' · ', j.escala, case when j.horarios is not null and j.horarios <> '{}'::jsonb and j.horarios <> '[]'::jsonb then j.horarios::text end), ''),
    'jornada_intervalo', case when j.intervalo_min is not null then j.intervalo_min || ' min' end,
    'inscr_orgao_classe', nullif(_cref, ''),
    'empresa_razao_social', coalesce(emp.razao_social, emp.nome), 'empresa_cnpj', emp.cnpj,
    'data_fim', v.experiencia_ate,
    'carga_horaria_semanal', case when j.carga_semanal_min is not null then round(j.carga_semanal_min / 60.0, 1) end,
    'valor_bolsa', case when v.tipo_vinculo = 'estagio' then coalesce(r.salario, r.valor_hora) end));
end $$;
revoke execute on function public.m4_esperado_contrato_trabalho(uuid) from public, anon;
grant execute on function public.m4_esperado_contrato_trabalho(uuid) to authenticated, service_role;
