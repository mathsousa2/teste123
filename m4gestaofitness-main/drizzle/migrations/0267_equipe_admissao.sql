-- 0267 · M4 Equipe › Nova admissão (D-56, D-57, D-60, D-61, D-63).
-- O gerente da unidade (ou quem administra o cliente) abre e conclui a admissão numa chamada só:
-- pessoa (pelo CPF, reaproveitada se já existe), vínculo, salário, jornada, vale-transporte e documentos entregues.
-- Tudo numa transação: ou entra inteiro, ou nada entra. Só acrescenta; não muda nem apaga nada que já existe.

-- 1. Quem pode admitir numa unidade: quem administra o cliente dono dela, ou o gerente daquela unidade.
create or replace function public.m4_pode_admitir(_uid uuid, _unidade uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from m4_unidades u
     where u.id = _unidade and (
       m4_admin_cliente(_uid, u.empresa_id)
       or exists (select 1 from m4_atuacoes a
                   where a.user_id = _uid and a.empresa_id = u.empresa_id and a.cargo = 'gerente_unidade'
                     and (a.todas_unidades or exists (select 1 from m4_atuacao_unidades au
                                                       where au.atuacao_id = a.id and au.unidade_id = u.id)))))
$$;
revoke execute on function public.m4_pode_admitir(uuid, uuid) from public, anon, authenticated;
grant execute on function public.m4_pode_admitir(uuid, uuid) to service_role;

-- 2. As unidades em que a pessoa logada pode admitir (a tela monta a escolha a partir daqui).
create or replace function public.m4_unidades_que_admito()
returns setof uuid language sql stable security definer set search_path = public as $$
  select u.id from m4_unidades u where public.m4_pode_admitir(auth.uid(), u.id)
$$;
revoke execute on function public.m4_unidades_que_admito() from public, anon, authenticated;
grant execute on function public.m4_unidades_que_admito() to authenticated, service_role;

-- 3. A admissão inteira.
create or replace function public.m4_admitir(_d jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _unidade uuid := (_d->>'unidade_id')::uuid;
  _u record;
  _cargo record;
  _cpf text := regexp_replace(coalesce(_d->>'cpf',''), '\D', '', 'g');
  _nome text := trim(coalesce(_d->>'nome',''));
  _tipo text := _d->>'tipo_vinculo';
  _desde date := (_d->>'desde')::date;
  _parte uuid;
  _parte_nova boolean := false;
  _vinc uuid;
  _situacao text;
  _matricula integer;
  _faltam text[] := '{}';
  _entregues text[];
  _req record;
  _doc jsonb;
begin
  if _uid is null then raise exception 'Entre no M4 para admitir.'; end if;
  if _unidade is null or not public.m4_pode_admitir(_uid, _unidade) then
    raise exception 'Admitir nesta unidade é do gerente dela ou de quem administra o cliente.';
  end if;
  select id, empresa_id, entidade_id into _u from m4_unidades where id = _unidade;
  if _u.entidade_id is null then raise exception 'Esta unidade ainda não tem a empresa contratante (CNPJ) cadastrada.'; end if;

  select id, nome, exige_cref, ativo, empresa_id into _cargo from m4_cargos_trabalho where id = (_d->>'cargo_trabalho_id')::uuid;
  if _cargo.id is null or _cargo.empresa_id <> _u.empresa_id or not _cargo.ativo then
    raise exception 'Escolha um cargo ativo deste cliente.';
  end if;
  if _cpf !~ '^\d{11}$' then raise exception 'CPF inválido.'; end if;
  if length(_nome) < 3 then raise exception 'Informe o nome civil.'; end if;
  if _tipo is null or _tipo not in ('clt','pj','mei','estagio','jovem_aprendiz','autonomo','terceirizado') then
    raise exception 'Escolha o tipo de vínculo.';
  end if;
  if _desde is null then raise exception 'Informe a data de admissão.'; end if;
  if nullif(_d->>'salario','') is null and nullif(_d->>'valor_hora','') is null then
    raise exception 'Informe o salário ou o valor da hora.';
  end if;

  -- Pessoa: uma só por CPF, em todo o M4. Se já existe, reaproveita sem mexer nos dados dela.
  select id into _parte from entidades_juridicas where cpf = _cpf;
  if _parte is null then
    insert into entidades_juridicas (nome, tipo, documento, cpf) values (_nome, 'pf', 'cpf', _cpf) returning id into _parte;
    _parte_nova := true;
    insert into m4_pessoas (parte_id, nascimento, celular, email, rg_numero, rg_orgao, rg_uf, pis, atualizado_por)
    values (_parte, nullif(_d->>'nascimento','')::date, nullif(_d->>'celular',''), nullif(_d->>'email',''),
            nullif(_d->>'rg_numero',''), nullif(_d->>'rg_orgao',''), nullif(upper(_d->>'rg_uf'),''),
            nullif(regexp_replace(coalesce(_d->>'pis',''), '\D', '', 'g'),''), _uid);
  end if;
  if exists (select 1 from m4_vinculos where parte_id = _parte and empresa_id = _u.empresa_id
               and ate is null and situacao <> 'desligado') then
    raise exception 'Esta pessoa já tem um vínculo aberto neste cliente.';
  end if;

  -- Documentos: os obrigatórios para este vínculo e este cargo, contra os entregues.
  select coalesce(array_agg(x->>'tipo'), '{}') into _entregues from jsonb_array_elements(coalesce(_d->'documentos','[]')) x;
  for _req in
    select distinct e.tipo from m4_documentos_exigidos e
     where e.obrigatorio and (e.empresa_id is null or e.empresa_id = _u.empresa_id)
       and (e.tipos_vinculo is null or _tipo = any(e.tipos_vinculo))
       and (not e.so_se_cargo_exige_cref or _cargo.exige_cref)
  loop
    if not (_req.tipo = any(_entregues)) then _faltam := _faltam || _req.tipo; end if;
  end loop;
  _situacao := case when cardinality(_faltam) = 0 then 'ativo' else 'aguardando_documentos' end;

  insert into m4_vinculos (empresa_id, parte_id, contratante_unidade_id, contratante_entidade_id, tipo_vinculo,
                           cargo, cargo_trabalho_id, desde, experiencia_ate, situacao, criado_por)
  values (_u.empresa_id, _parte, _unidade, _u.entidade_id, _tipo, _cargo.nome, _cargo.id, _desde,
          nullif(_d->>'experiencia_ate','')::date, _situacao, _uid)
  returning id, matricula into _vinc, _matricula;

  insert into m4_vinculo_remuneracoes (vinculo_id, desde, salario, valor_hora, motivo, criado_por)
  values (_vinc, _desde, nullif(_d->>'salario','')::numeric, nullif(_d->>'valor_hora','')::numeric, 'admissao', _uid);

  if nullif(_d->>'escala','') is not null then
    insert into m4_vinculo_jornadas (vinculo_id, desde, carga_semanal_min, escala, horarios, intervalo_min, criado_por)
    values (_vinc, _desde, nullif(_d->>'carga_semanal_min','')::integer, _d->>'escala',
            coalesce(_d->'horarios','{}'::jsonb), nullif(_d->>'intervalo_min','')::integer, _uid);
  end if;

  if coalesce((_d->>'vale_transporte')::boolean, false) then
    insert into m4_vinculo_beneficios (vinculo_id, tipo, desde, valor_empresa, desconto_percentual, criado_por)
    values (_vinc, 'vale_transporte', _desde, nullif(_d->>'vt_valor_mes','')::numeric, 6, _uid);
  end if;

  for _doc in select * from jsonb_array_elements(coalesce(_d->'documentos','[]')) loop
    insert into m4_pessoa_documentos (parte_id, empresa_id, vinculo_id, tipo, validade, observacao, criado_por)
    values (_parte, _u.empresa_id, _vinc, _doc->>'tipo', nullif(_doc->>'validade','')::date,
            nullif(_doc->>'observacao',''), _uid);
  end loop;

  return jsonb_build_object('vinculo_id', _vinc, 'matricula', _matricula, 'situacao', _situacao,
                            'faltam', to_jsonb(_faltam), 'pessoa_nova', _parte_nova);
end $$;
revoke execute on function public.m4_admitir(jsonb) from public, anon, authenticated;
grant execute on function public.m4_admitir(jsonb) to authenticated, service_role;
comment on function public.m4_admitir(jsonb) is 'Nova admissão do M4 Equipe (0267): confere quem pode (m4_pode_admitir) e grava pessoa, vínculo, salário, jornada, VT e documentos numa transação.';
