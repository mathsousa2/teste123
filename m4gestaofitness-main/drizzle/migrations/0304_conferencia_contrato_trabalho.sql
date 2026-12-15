-- 0304 · Conferência do contrato de trabalho (Acordo) com a ficha do Equipe (D-95, passos 3–4 do PDF «Equipe × Acordo»).
-- (1) Anexar o PDF a um contrato «aguardando…» o põe na fila normal («recebido»), como qualquer contrato.
-- (2) m4_conferir_contrato_trabalho: compara o que foi LIDO do papel (legal_campos; vale o valor confirmado por pessoa
--     quando houver) com o ESPERADO do Equipe. Diferença → apontamento aberto (aba Apontamentos do Acordo e do Equipe),
--     um por campo; quando volta a bater, o apontamento fecha sozinho («corrigido», motivo dito). Nunca corrige dado:
--     quem decide é pessoa (corrigir a ficha no Equipe, ou anexar aditivo).
-- (3) Roda sozinha: ao terminar a leitura, ao confirmar um campo no Acordo, e quando a ficha do Equipe muda.
-- Campos comparados: só os que têm contraparte segura (CPF, PIS, nome, cargo, salário/bolsa, datas, prazo, carga,
-- CNPJ do empregador). Os demais ficam só informativos. Sem valor de um dos lados → não compara (falta é do Equipe).

-- (1)
create or replace function public.legal_documentos_tira_do_aguardo() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  update legal_contratos set status = 'recebido', updated_at = now()
   where id = new.contrato_id and status in ('aguardando_assinatura', 'aguardando_anexo');
  return new;
end $$;
revoke execute on function public.legal_documentos_tira_do_aguardo() from public, anon, authenticated;
drop trigger if exists legal_documentos_tira_do_aguardo on public.legal_documentos;
create trigger legal_documentos_tira_do_aguardo after insert on public.legal_documentos
  for each row execute function public.legal_documentos_tira_do_aguardo();

-- O «esperado» sem a checagem de quem pede (uso interno do servidor); a versão pública continua com a checagem.
create or replace function public.m4_esperado_contrato_trabalho_base(_vinculo uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v record; p record; r record; j record; emp record; _cref text; _ctps text; _dias int;
begin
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
revoke execute on function public.m4_esperado_contrato_trabalho_base(uuid) from public, anon, authenticated;
grant execute on function public.m4_esperado_contrato_trabalho_base(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.m4_esperado_contrato_trabalho(_vinculo uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
begin
  if not public.m4_pode_ver_vinculo(auth.uid(), _vinculo) and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Sem permissão para ver este colaborador.';
  end if;
  return public.m4_esperado_contrato_trabalho_base(_vinculo);
end $function$;

-- Normalização para comparar texto: sem acento, maiúsculo, espaços simples.
create or replace function public.m4_norm_texto(_t text) returns text language sql immutable set search_path to 'public' as $$
  select nullif(upper(regexp_replace(btrim(extensions.unaccent(coalesce(_t, ''))), '\s+', ' ', 'g')), '')
$$;
revoke execute on function public.m4_norm_texto(text) from public, anon;
grant execute on function public.m4_norm_texto(text) to authenticated, service_role;

-- (2)
create or replace function public.m4_conferir_contrato_trabalho(_contrato uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c record; _esp jsonb; _nome text; g record; l record; _lido text; _esperado text; _bate boolean;
        _modo text; _chave text; _res jsonb := '[]'::jsonb; _lido_n numeric; _esp_n numeric;
begin
  select lc.id, lc.vinculo_id, lc.perfil, lc.m4_unidade_id, lc.status into c from legal_contratos lc where lc.id = _contrato;
  if c.id is null or c.vinculo_id is null or c.perfil not in ('trabalhista_clt', 'trabalhista_estagio') then return null; end if;
  _esp := public.m4_esperado_contrato_trabalho_base(c.vinculo_id);
  _nome := coalesce(_esp->>'pessoa_nome', 'colaborador');
  for g in select campo, rotulo, tipo from legal_gabaritos where perfil = c.perfil and ativo order by ordem loop
    _modo := case
      when g.campo in ('pessoa_cpf', 'pis', 'empresa_cnpj') then 'digitos'
      when g.campo in ('salario', 'valor_bolsa', 'prazo_dias', 'carga_horaria_semanal') then 'numero'
      when g.campo in ('data_inicio', 'termino_previsto', 'data_fim') then 'data'
      when g.campo in ('pessoa_nome', 'cargo') then 'texto'
      else null end;
    if _modo is null then continue; end if;
    select * into l from legal_campos where contrato_id = c.id and campo = g.campo order by extraido_em desc nulls last limit 1;
    _lido := case when l.id is null or coalesce(l.nao_encontrado, false) then null
                  else coalesce(l.valor_confirmado, l.valor_texto, l.valor_num::text, l.valor_data::text) end;
    _esperado := _esp->>g.campo;
    _chave := 'trabalho.' || c.vinculo_id || '.' || g.campo;
    if _lido is null or _esperado is null then
      _res := _res || jsonb_build_object('campo', g.campo, 'rotulo', g.rotulo, 'lido', _lido, 'esperado', _esperado, 'estado', 'sem_comparacao');
      continue;
    end if;
    if _modo = 'digitos' then
      _bate := regexp_replace(_lido, '\D', '', 'g') = regexp_replace(_esperado, '\D', '', 'g');
    elsif _modo = 'numero' then
      begin
        _lido_n := coalesce(l.valor_num, replace(replace(regexp_replace(_lido, '[^0-9,.-]', '', 'g'), '.', ''), ',', '.')::numeric);
        _esp_n := _esperado::numeric;
        _bate := abs(_lido_n - _esp_n) < 0.01;
      exception when others then _bate := null; end;
    elsif _modo = 'data' then
      begin _bate := coalesce(l.valor_data, _lido::date) = _esperado::date; exception when others then _bate := null; end;
    else
      _bate := public.m4_norm_texto(_lido) = public.m4_norm_texto(_esperado);
    end if;
    if _bate is null then
      _res := _res || jsonb_build_object('campo', g.campo, 'rotulo', g.rotulo, 'lido', _lido, 'esperado', _esperado, 'estado', 'sem_comparacao');
      continue;
    end if;
    if _bate then
      update m4_apontamentos set estado = 'corrigido', decidido_em = now(),
             motivo = 'Conferência refeita: o contrato e a ficha do Equipe agora batem.'
       where unidade_id = c.m4_unidade_id and chave = _chave and estado = 'aberto';
    else
      insert into m4_apontamentos (unidade_id, assunto, chave, modulos, par, fontes, contrato_id, estado)
      values (c.m4_unidade_id, g.rotulo || ' · ' || _nome, _chave, array['acordo', 'equipe'], 'contrato de trabalho × ficha do Equipe',
              jsonb_build_array(
                jsonb_build_object('nome', 'Contrato de trabalho', 'valor', _lido,
                                   'origem', 'M4 Acordo · ' || case when l.valor_confirmado is not null then 'confirmado' else 'lido do PDF' end
                                             || coalesce(' (pág. ' || l.pagina || ')', '')),
                jsonb_build_object('nome', 'Ficha do Equipe', 'valor', _esperado, 'origem', 'Equipe › colaborador')),
              c.id, 'aberto')
      on conflict (unidade_id, chave) where estado = 'aberto'
      do update set fontes = excluded.fontes, assunto = excluded.assunto, contrato_id = excluded.contrato_id;
    end if;
    _res := _res || jsonb_build_object('campo', g.campo, 'rotulo', g.rotulo, 'lido', _lido, 'esperado', _esperado,
                                       'estado', case when _bate then 'confere' else 'diverge' end);
  end loop;
  return _res;
end $$;
revoke execute on function public.m4_conferir_contrato_trabalho(uuid) from public, anon, authenticated;
grant execute on function public.m4_conferir_contrato_trabalho(uuid) to service_role;

-- (3) quando roda
create or replace function public.legal_contratos_conferir_trabalho() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.vinculo_id is not null and new.extracao_status = 'ok' and old.extracao_status is distinct from 'ok' then
    perform public.m4_conferir_contrato_trabalho(new.id);
  end if;
  return new;
end $$;
revoke execute on function public.legal_contratos_conferir_trabalho() from public, anon, authenticated;
drop trigger if exists legal_contratos_conferir_trabalho on public.legal_contratos;
create trigger legal_contratos_conferir_trabalho after update of extracao_status on public.legal_contratos
  for each row execute function public.legal_contratos_conferir_trabalho();

create or replace function public.legal_campos_conferir_trabalho() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.valor_confirmado is distinct from old.valor_confirmado
     and exists (select 1 from legal_contratos where id = new.contrato_id and vinculo_id is not null) then
    perform public.m4_conferir_contrato_trabalho(new.contrato_id);
  end if;
  return new;
end $$;
revoke execute on function public.legal_campos_conferir_trabalho() from public, anon, authenticated;
drop trigger if exists legal_campos_conferir_trabalho on public.legal_campos;
create trigger legal_campos_conferir_trabalho after update of valor_confirmado on public.legal_campos
  for each row execute function public.legal_campos_conferir_trabalho();

-- Ficha do Equipe mudou → reconfere o contrato aberto do vínculo (se já foi lido).
create or replace function public.m4_equipe_reconferir_contrato() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare _v uuid; _c uuid;
begin
  if tg_table_name = 'm4_pessoas' then
    for _c in select lc.id from legal_contratos lc join m4_vinculos v on v.id = lc.vinculo_id
               where v.parte_id = new.parte_id and lc.status <> 'arquivado' and lc.extracao_status = 'ok' loop
      perform public.m4_conferir_contrato_trabalho(_c);
    end loop;
    return new;
  end if;
  _v := case when tg_table_name = 'm4_vinculos' then new.id else new.vinculo_id end;
  select id into _c from legal_contratos where vinculo_id = _v and status <> 'arquivado' and extracao_status = 'ok';
  if _c is not null then perform public.m4_conferir_contrato_trabalho(_c); end if;
  return new;
end $$;
revoke execute on function public.m4_equipe_reconferir_contrato() from public, anon, authenticated;
drop trigger if exists m4_equipe_reconferir_contrato on public.m4_vinculos;
create trigger m4_equipe_reconferir_contrato after update of desde, experiencia_ate, cargo_trabalho_id, contratante_entidade_id on public.m4_vinculos
  for each row execute function public.m4_equipe_reconferir_contrato();
drop trigger if exists m4_equipe_reconferir_contrato on public.m4_vinculo_remuneracoes;
create trigger m4_equipe_reconferir_contrato after insert or update on public.m4_vinculo_remuneracoes
  for each row execute function public.m4_equipe_reconferir_contrato();
drop trigger if exists m4_equipe_reconferir_contrato on public.m4_vinculo_jornadas;
create trigger m4_equipe_reconferir_contrato after insert or update on public.m4_vinculo_jornadas
  for each row execute function public.m4_equipe_reconferir_contrato();
drop trigger if exists m4_equipe_reconferir_contrato on public.m4_pessoas;
create trigger m4_equipe_reconferir_contrato after update of pis, ctps_numero, ctps_serie on public.m4_pessoas
  for each row execute function public.m4_equipe_reconferir_contrato();
