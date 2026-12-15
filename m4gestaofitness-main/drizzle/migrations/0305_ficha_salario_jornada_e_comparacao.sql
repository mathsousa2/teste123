-- 0305 · Ficha do colaborador: comparação contrato × ficha para a TELA, e salário/jornada alteráveis (D-97)
-- (1) O esperado do contrato de ADMISSÃO usa o salário e a jornada em vigor na data de início do vínculo,
--     não os de hoje — senão todo aumento viraria «não bate» para sempre. Aumento vai para o histórico
--     (e, quando houver, para um aditivo no Acordo), nunca para a conferência do contrato de admissão.
-- (2) m4_comparar_contrato_trabalho: a comparação SEM escrever nada (a tela lê; a conferência grava).
--     m4_conferir_contrato_trabalho passa a usar ela — uma regra só para tela e apontamento.
-- (3) m4_registrar_remuneracao / m4_registrar_jornada: alteração entra como linha nova, com data e motivo;
--     «corrigir a da admissão» corrige a primeira linha e guarda o valor anterior na observação.
--     Quem pode: o mesmo que completa a ficha (m4_pode_anexar). Nada é apagado.
-- Reversível: funções novas/substituídas; nenhum dado existente muda (0 vínculos hoje).

-- (1)
CREATE OR REPLACE FUNCTION public.m4_esperado_contrato_trabalho_base(_vinculo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v record; p record; r record; j record; emp record; _cref text; _ctps text; _dias int;
begin
  select vv.*, e.nome, e.cpf, ct.nome as cargo_nome into v
    from m4_vinculos vv left join entidades_juridicas e on e.id = vv.parte_id
    left join m4_cargos_trabalho ct on ct.id = vv.cargo_trabalho_id where vv.id = _vinculo;
  if v.id is null then return null; end if;
  select * into p from m4_pessoas where parte_id = v.parte_id;
  select * into r from m4_vinculo_remuneracoes where vinculo_id = _vinculo and desde <= coalesce(v.desde, current_date) order by desde desc, criado_em desc limit 1;
  if r.id is null then select * into r from m4_vinculo_remuneracoes where vinculo_id = _vinculo order by desde, criado_em limit 1; end if;
  select * into j from m4_vinculo_jornadas where vinculo_id = _vinculo and desde <= coalesce(v.desde, current_date) order by desde desc, criado_em desc limit 1;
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
end $function$;
revoke execute on function public.m4_esperado_contrato_trabalho_base(uuid) from public, anon, authenticated;
grant execute on function public.m4_esperado_contrato_trabalho_base(uuid) to service_role;

-- (2)
create or replace function public.m4_comparar_contrato_trabalho(_contrato uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c record; _esp jsonb; g record; l record; _lido text; _esperado text; _bate boolean; _modo text;
        _res jsonb := '[]'::jsonb; _lido_n numeric; _esp_n numeric;
begin
  select lc.id, lc.vinculo_id, lc.perfil into c from legal_contratos lc where lc.id = _contrato;
  if c.id is null or c.vinculo_id is null or c.perfil not in ('trabalhista_clt', 'trabalhista_estagio') then return null; end if;
  _esp := public.m4_esperado_contrato_trabalho_base(c.vinculo_id);
  for g in select campo, rotulo from legal_gabaritos where perfil = c.perfil and ativo order by ordem loop
    _modo := case
      when g.campo in ('pessoa_cpf', 'pis', 'empresa_cnpj') then 'digitos'
      when g.campo in ('salario', 'valor_bolsa', 'prazo_dias', 'carga_horaria_semanal') then 'numero'
      when g.campo in ('data_inicio', 'termino_previsto', 'data_fim') then 'data'
      when g.campo in ('pessoa_nome', 'cargo') then 'texto'
      else null end;
    if _modo is null then continue; end if;
    l := null;
    select * into l from legal_campos where contrato_id = c.id and campo = g.campo order by extraido_em desc nulls last limit 1;
    _lido := case when l.id is null or coalesce(l.nao_encontrado, false) then null
                  else coalesce(l.valor_confirmado, l.valor_texto, l.valor_num::text, l.valor_data::text) end;
    _esperado := _esp->>g.campo;
    _bate := null;
    if _lido is not null and _esperado is not null then
      if _modo = 'digitos' then
        _bate := regexp_replace(_lido, '\D', '', 'g') = regexp_replace(_esperado, '\D', '', 'g');
      elsif _modo = 'numero' then
        begin
          _lido_n := coalesce(case when l.valor_confirmado is null then l.valor_num end,
                              replace(replace(regexp_replace(_lido, '[^0-9,.-]', '', 'g'), '.', ''), ',', '.')::numeric);
          _esp_n := _esperado::numeric;
          _bate := abs(_lido_n - _esp_n) < 0.01;
        exception when others then _bate := null; end;
      elsif _modo = 'data' then
        begin _bate := coalesce(case when l.valor_confirmado is null then l.valor_data end, _lido::date) = _esperado::date;
        exception when others then _bate := null; end;
      else
        _bate := public.m4_norm_texto(_lido) = public.m4_norm_texto(_esperado);
      end if;
    end if;
    _res := _res || jsonb_build_object('campo', g.campo, 'rotulo', g.rotulo, 'modo', _modo, 'lido', _lido, 'esperado', _esperado,
      'estado', case when _lido is null and l.id is null then 'nao_lido' when _lido is null then 'nao_encontrado'
                     when _esperado is null then 'sem_ficha' when _bate is null then 'sem_comparacao'
                     when _bate then 'confere' else 'diverge' end,
      'origem', case when l.valor_confirmado is not null then 'confirmado' when l.id is not null then 'lido do PDF' end,
      'pagina', l.pagina);
  end loop;
  return _res;
end $$;
revoke execute on function public.m4_comparar_contrato_trabalho(uuid) from public, anon, authenticated;
grant execute on function public.m4_comparar_contrato_trabalho(uuid) to service_role;

create or replace function public.m4_conferir_contrato_trabalho(_contrato uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c record; _res jsonb; x jsonb; _nome text; _chave text;
begin
  select lc.id, lc.vinculo_id, lc.m4_unidade_id into c from legal_contratos lc where lc.id = _contrato;
  _res := public.m4_comparar_contrato_trabalho(_contrato);
  if _res is null then return null; end if;
  select e.nome into _nome from m4_vinculos v join entidades_juridicas e on e.id = v.parte_id where v.id = c.vinculo_id;
  _nome := coalesce(_nome, 'colaborador');
  for x in select * from jsonb_array_elements(_res) loop
    _chave := 'trabalho.' || c.vinculo_id || '.' || (x->>'campo');
    if x->>'estado' = 'confere' then
      update m4_apontamentos set estado = 'corrigido', decidido_em = now(),
             motivo = 'Conferência refeita: o contrato e a ficha do Equipe agora batem.'
       where unidade_id = c.m4_unidade_id and chave = _chave and estado = 'aberto';
    elsif x->>'estado' = 'diverge' then
      insert into m4_apontamentos (unidade_id, assunto, chave, modulos, par, fontes, contrato_id, estado)
      values (c.m4_unidade_id, (x->>'rotulo') || ' · ' || _nome, _chave, array['acordo', 'equipe'], 'contrato de trabalho × ficha do Equipe',
              jsonb_build_array(
                jsonb_build_object('nome', 'Contrato de trabalho', 'valor', x->>'lido',
                                   'origem', 'M4 Acordo · ' || coalesce(x->>'origem', 'lido do PDF') || coalesce(' (pág. ' || (x->>'pagina') || ')', '')),
                jsonb_build_object('nome', 'Ficha do Equipe', 'valor', x->>'esperado', 'origem', 'Equipe › colaborador')),
              c.id, 'aberto')
      on conflict (unidade_id, chave) where estado = 'aberto'
      do update set fontes = excluded.fontes, assunto = excluded.assunto, contrato_id = excluded.contrato_id;
    end if;
  end loop;
  return _res;
end $$;
revoke execute on function public.m4_conferir_contrato_trabalho(uuid) from public, anon, authenticated;
grant execute on function public.m4_conferir_contrato_trabalho(uuid) to service_role;

-- (3)
create or replace function public.m4_registrar_remuneracao(_vinculo uuid, _desde date, _salario numeric, _valor_hora numeric,
  _motivo text, _observacao text, _corrigir_admissao boolean default false) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v record; r record; _id uuid; _quem text;
begin
  if not public.m4_pode_anexar(_vinculo) then raise exception 'Sem permissão para alterar esta ficha.'; end if;
  select * into v from m4_vinculos where id = _vinculo;
  if v.situacao = 'desligado' then raise exception 'Este vínculo está encerrado.'; end if;
  if _salario is null and _valor_hora is null then raise exception 'Informe o salário do mês ou o valor da hora.'; end if;
  if coalesce(_salario, 0) < 0 or coalesce(_valor_hora, 0) < 0 then raise exception 'O valor não pode ser negativo.'; end if;
  select display_name into _quem from profiles where id = auth.uid();
  if _corrigir_admissao then
    select * into r from m4_vinculo_remuneracoes where vinculo_id = _vinculo order by desde, criado_em limit 1;
    if r.id is null then raise exception 'Não há salário de admissão para corrigir.'; end if;
    update m4_vinculo_remuneracoes set salario = _salario, valor_hora = _valor_hora,
      observacao = concat_ws(E'\n', observacao, format('Corrigido em %s por %s: era %s%s.', to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'),
        coalesce(_quem, 'alguém'), coalesce('R$ ' || translate(to_char(r.salario, 'FM999,999,990.00'), ',.', '.,') || ' por mês', 'R$ ' || translate(to_char(r.valor_hora, 'FM999,999,990.00'), ',.', '.,') || ' por hora'),
        coalesce(' — ' || nullif(btrim(_observacao), ''), '')))
     where id = r.id returning id into _id;
    return _id;
  end if;
  if _motivo is null or _motivo not in ('dissidio', 'promocao', 'merito', 'ajuste', 'outro') then raise exception 'Escolha o motivo da alteração.'; end if;
  if _desde is null then raise exception 'Informe a partir de quando vale.'; end if;
  if v.desde is not null and _desde <= v.desde then raise exception 'A alteração tem de valer depois da admissão (%). Para corrigir o valor da admissão, use «Corrigir o da admissão».', to_char(v.desde, 'DD/MM/YYYY'); end if;
  if exists (select 1 from m4_vinculo_remuneracoes where vinculo_id = _vinculo and desde = _desde) then
    raise exception 'Já existe um salário registrado a partir de %.', to_char(_desde, 'DD/MM/YYYY'); end if;
  insert into m4_vinculo_remuneracoes (vinculo_id, desde, salario, valor_hora, motivo, observacao, criado_por)
  values (_vinculo, _desde, _salario, _valor_hora, _motivo, nullif(btrim(_observacao), ''), auth.uid()) returning id into _id;
  return _id;
end $$;
revoke execute on function public.m4_registrar_remuneracao(uuid, date, numeric, numeric, text, text, boolean) from public, anon;
grant execute on function public.m4_registrar_remuneracao(uuid, date, numeric, numeric, text, text, boolean) to authenticated, service_role;

create or replace function public.m4_registrar_jornada(_vinculo uuid, _desde date, _carga_semanal_min integer, _escala text,
  _intervalo_min integer, _corrigir_admissao boolean default false) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v record; j record; _id uuid;
begin
  if not public.m4_pode_anexar(_vinculo) then raise exception 'Sem permissão para alterar esta ficha.'; end if;
  select * into v from m4_vinculos where id = _vinculo;
  if v.situacao = 'desligado' then raise exception 'Este vínculo está encerrado.'; end if;
  if _carga_semanal_min is null and _escala is null and _intervalo_min is null then raise exception 'Informe a carga, a escala ou o intervalo.'; end if;
  if _corrigir_admissao then
    select * into j from m4_vinculo_jornadas where vinculo_id = _vinculo order by desde, criado_em limit 1;
    if j.id is null then
      insert into m4_vinculo_jornadas (vinculo_id, desde, carga_semanal_min, escala, intervalo_min, criado_por)
      values (_vinculo, coalesce(v.desde, current_date), _carga_semanal_min, _escala, _intervalo_min, auth.uid()) returning id into _id;
      return _id;
    end if;
    update m4_vinculo_jornadas set carga_semanal_min = _carga_semanal_min, escala = _escala, intervalo_min = _intervalo_min
     where id = j.id returning id into _id;
    return _id;
  end if;
  if _desde is null then raise exception 'Informe a partir de quando vale.'; end if;
  if v.desde is not null and _desde <= v.desde then raise exception 'A alteração tem de valer depois da admissão (%). Para corrigir a jornada da admissão, use «Corrigir o da admissão».', to_char(v.desde, 'DD/MM/YYYY'); end if;
  if exists (select 1 from m4_vinculo_jornadas where vinculo_id = _vinculo and desde = _desde) then
    raise exception 'Já existe uma jornada registrada a partir de %.', to_char(_desde, 'DD/MM/YYYY'); end if;
  insert into m4_vinculo_jornadas (vinculo_id, desde, carga_semanal_min, escala, intervalo_min, criado_por)
  values (_vinculo, _desde, _carga_semanal_min, _escala, _intervalo_min, auth.uid()) returning id into _id;
  return _id;
end $$;
revoke execute on function public.m4_registrar_jornada(uuid, date, integer, text, integer, boolean) from public, anon;
grant execute on function public.m4_registrar_jornada(uuid, date, integer, text, integer, boolean) to authenticated, service_role;
