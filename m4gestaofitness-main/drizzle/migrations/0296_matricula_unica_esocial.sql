-- 0296 · Matrícula = código da folha = matrícula do eSocial (D-85). Um número por pessoa em cada EMPRESA,
-- e a empresa do eSocial é a raiz do CNPJ (8 primeiros números): filiais dividem a mesma sequência.
-- Aceita a matrícula que a pessoa já tem na folha do contador; o M4 continua depois do maior número.
-- Aditiva (coluna nova + índice + gatilho e m4_admitir com a mesma assinatura). 0 vínculos no banco ao escrever.

alter table public.m4_vinculos add column if not exists empregador_raiz text;
create unique index if not exists m4_vinculos_matricula_raiz_un on public.m4_vinculos (empregador_raiz, matricula)
  where matricula is not null and empregador_raiz is not null;

create or replace function public.m4_vinculos_matricula() returns trigger language plpgsql
  security definer set search_path = public as $$
begin
  if new.contratante_entidade_id is not null then
    select coalesce(nullif(left(regexp_replace(coalesce(e.cnpj, ''), '\D', '', 'g'), 8), ''), e.id::text)
      into new.empregador_raiz from entidades_juridicas e where e.id = new.contratante_entidade_id;
  end if;
  if new.empregador_raiz is not null then
    perform pg_advisory_xact_lock(hashtext('m4_matricula:' || new.empregador_raiz));
    if new.matricula is null and new.situacao <> 'rascunho' then
      select coalesce(max(matricula), 0) + 1 into new.matricula from m4_vinculos where empregador_raiz = new.empregador_raiz;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.m4_vinculos_matricula() from public, anon, authenticated;

-- Quem já existe (hoje 0) ganha a raiz.
update public.m4_vinculos v set empregador_raiz = coalesce(nullif(left(regexp_replace(coalesce(e.cnpj, ''), '\D', '', 'g'), 8), ''), e.id::text)
  from public.entidades_juridicas e where e.id = v.contratante_entidade_id and v.empregador_raiz is null;

create or replace function public.m4_admitir(_d jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
  _avisos text[] := '{}';
  _req record;
  _doc jsonb;
  _p record;
  _docs jsonb := coalesce(_d->'documentos','[]'::jsonb);
  _aso jsonb;
  _cref jsonb;
  _cb jsonb := _d->'conta_bancaria';
  -- Várias chaves Pix (D-83): lista «chaves_pix»; o formato antigo (pix dentro de conta_bancaria) ainda vale.
  _pix jsonb := coalesce(_d->'chaves_pix','[]'::jsonb)
    || case when nullif(trim(_d->'conta_bancaria'->>'pix_chave'),'') is not null
            then jsonb_build_array(jsonb_build_object('pix_tipo', _d->'conta_bancaria'->>'pix_tipo', 'pix_chave', _d->'conta_bancaria'->>'pix_chave'))
            else '[]'::jsonb end;
  _k jsonb;
  _primeira boolean := true;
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

  -- Pessoa: uma só por CPF, em todo o M4. Se já existe, NÃO troca o que já está preenchido;
  -- só completa o que estava em branco (D-76: os dados dos documentos são preenchidos por quem admite).
  select id into _parte from entidades_juridicas where cpf = _cpf;
  if _parte is null then
    insert into entidades_juridicas (nome, tipo, documento, cpf) values (_nome, 'pf', 'cpf', _cpf) returning id into _parte;
    _parte_nova := true;
    insert into m4_pessoas (parte_id, atualizado_por) values (_parte, _uid);
  elsif not exists (select 1 from m4_pessoas where parte_id = _parte) then
    insert into m4_pessoas (parte_id, atualizado_por) values (_parte, _uid);
  end if;
  update m4_pessoas set
    nascimento   = coalesce(nascimento,   nullif(_d->>'nascimento','')::date),
    celular      = coalesce(celular,      nullif(_d->>'celular','')),
    email        = coalesce(email,        nullif(_d->>'email','')),
    rg_numero    = coalesce(rg_numero,    nullif(_d->>'rg_numero','')),
    rg_orgao     = coalesce(rg_orgao,     nullif(_d->>'rg_orgao','')),
    rg_uf        = coalesce(rg_uf,        nullif(upper(_d->>'rg_uf'),'')),
    rg_emissao   = coalesce(rg_emissao,   nullif(_d->>'rg_emissao','')::date),
    pis          = coalesce(pis,          nullif(regexp_replace(coalesce(_d->>'pis',''), '\D', '', 'g'),'')),
    ctps_numero  = coalesce(ctps_numero,  nullif(_d->>'ctps_numero','')),
    ctps_serie   = coalesce(ctps_serie,   nullif(_d->>'ctps_serie','')),
    ctps_digital = ctps_digital or coalesce((_d->>'ctps_digital')::boolean, false),
    cep          = coalesce(cep,          nullif(regexp_replace(coalesce(_d->>'cep',''), '\D', '', 'g'),'')),
    logradouro   = coalesce(logradouro,   nullif(_d->>'logradouro','')),
    numero       = coalesce(numero,       nullif(_d->>'numero','')),
    complemento  = coalesce(complemento,  nullif(_d->>'complemento','')),
    bairro       = coalesce(bairro,       nullif(_d->>'bairro','')),
    cidade       = coalesce(cidade,       nullif(_d->>'cidade','')),
    uf           = coalesce(uf,           nullif(upper(_d->>'uf'),'')),
    atualizado_em = now(), atualizado_por = _uid
  where parte_id = _parte;

  if exists (select 1 from m4_vinculos where parte_id = _parte and empresa_id = _u.empresa_id
               and ate is null and situacao <> 'desligado') then
    raise exception 'Esta pessoa já tem um vínculo aberto neste cliente.';
  end if;

  select * into _p from m4_pessoas where parte_id = _parte;
  select x into _aso  from jsonb_array_elements(_docs) x where x->>'tipo' = 'aso_admissional' limit 1;
  select x into _cref from jsonb_array_elements(_docs) x where x->>'tipo' = 'cref' limit 1;

  -- Documentos obrigatórios para este vínculo e cargo: falta = falta o DADO (D-76).
  for _req in
    select distinct e.tipo from m4_documentos_exigidos e
     where e.obrigatorio and (e.empresa_id is null or e.empresa_id = _u.empresa_id)
       and (e.tipos_vinculo is null or _tipo = any(e.tipos_vinculo))
       and (not e.so_se_cargo_exige_cref or _cargo.exige_cref)
  loop
    if not (case _req.tipo
      when 'rg_cpf' then coalesce(_p.rg_numero,'') <> ''
      when 'pis' then coalesce(_p.pis,'') ~ '^\d{11}$'
      when 'ctps' then _p.ctps_digital or coalesce(_p.ctps_numero,'') <> ''
      when 'aso_admissional' then nullif(_aso->>'data_documento','') is not null and nullif(_aso->>'resultado','') is not null
      when 'cref' then nullif(_cref->>'numero','') is not null and nullif(_cref->>'validade','') is not null
      when 'comprovante_residencia' then coalesce(_p.cep,'') ~ '^\d{8}$' and coalesce(_p.logradouro,'') <> ''
                                       and coalesce(_p.numero,'') <> '' and coalesce(_p.cidade,'') <> '' and coalesce(_p.uf,'') <> ''
      when 'conta_bancaria' then nullif(_cb->>'banco_entidade_id','') is not null
                                 or exists (select 1 from jsonb_array_elements(_pix) k where nullif(trim(k->>'pix_chave'),'') is not null)
                                 or exists (select 1 from m4_pessoa_contas_bancarias c where c.parte_id = _parte and c.empresa_id = _u.empresa_id and c.ativo)
      else exists (select 1 from jsonb_array_elements(_docs) x where x->>'tipo' = _req.tipo)
    end) then _faltam := _faltam || _req.tipo; end if;
  end loop;
  if _aso->>'resultado' = 'inapto' then _avisos := _avisos || 'aso_inapto'::text; end if;
  _situacao := case when cardinality(_faltam) = 0 then 'ativo' else 'aguardando_documentos' end;

  if nullif(_d->>'raca_cor','') is null
     and not exists (select 1 from m4_pessoa_sensiveis s where s.parte_id = _parte and s.empresa_id = _u.empresa_id) then
    raise exception 'Informe a raça/cor declarada pela pessoa (pode ser «Prefere não informar»).';
  end if;
  if nullif(_d->>'raca_cor','') is not null then
    insert into m4_pessoa_sensiveis (parte_id, empresa_id, raca_cor, registrado_por)
    values (_parte, _u.empresa_id, _d->>'raca_cor', _uid)
    on conflict (parte_id, empresa_id) do update set raca_cor = excluded.raca_cor, declarado_em = now(), registrado_por = excluded.registrado_por;
  end if;

  -- Matrícula (D-85): um número só por pessoa em cada empresa = código da folha = matrícula do eSocial.
  -- Quem já tem o código na folha do contador entra com ele; senão o M4 dá o próximo da empresa (raiz do CNPJ).
  if nullif(_d->>'matricula','') is not null and (_d->>'matricula') !~ '^[1-9][0-9]{0,8}$' then
    raise exception 'A matrícula é um número inteiro a partir de 1.';
  end if;
  begin
    insert into m4_vinculos (empresa_id, parte_id, contratante_unidade_id, contratante_entidade_id, tipo_vinculo,
                             cargo, cargo_trabalho_id, desde, experiencia_ate, situacao, matricula, criado_por)
    values (_u.empresa_id, _parte, _unidade, _u.entidade_id, _tipo, _cargo.nome, _cargo.id, _desde,
            nullif(_d->>'experiencia_ate','')::date, _situacao, nullif(_d->>'matricula','')::integer, _uid)
    returning id, matricula into _vinc, _matricula;
  exception when unique_violation then
    raise exception 'A matrícula % já é de outra pessoa nesta empresa.', _d->>'matricula';
  end;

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

  -- Uma linha por documento com dado (ASO, CREF…); o arquivo fica para o anexo opcional.
  for _doc in select * from jsonb_array_elements(_docs) loop
    insert into m4_pessoa_documentos (parte_id, empresa_id, vinculo_id, tipo, numero, uf, categoria, data_documento,
                                      resultado, medico, validade, observacao, criado_por)
    values (_parte, _u.empresa_id, _vinc, _doc->>'tipo', nullif(_doc->>'numero',''), nullif(upper(_doc->>'uf'),''),
            nullif(_doc->>'categoria',''), nullif(_doc->>'data_documento','')::date, nullif(_doc->>'resultado',''),
            nullif(_doc->>'medico',''), nullif(_doc->>'validade','')::date, nullif(_doc->>'observacao',''), _uid);
  end loop;

  -- Conta para receber (TED) e chaves Pix (D-80, D-83). Cada uma é uma linha; a primeira é a principal (a da folha).
  if jsonb_typeof(_pix) <> 'array' or jsonb_array_length(_pix) > 5 then raise exception 'Até 5 chaves Pix.'; end if;
  if exists (select 1 from jsonb_array_elements(_pix) k
              where nullif(trim(k->>'pix_chave'),'') is not null and nullif(k->>'pix_tipo','') is null) then
    raise exception 'Informe o tipo da chave Pix.';
  end if;
  if (select count(*) <> count(distinct lower(trim(k->>'pix_chave'))) from jsonb_array_elements(_pix) k
       where nullif(trim(k->>'pix_chave'),'') is not null) then
    raise exception 'A mesma chave Pix está repetida.';
  end if;
  if nullif(_cb->>'banco_entidade_id','') is not null then
    if not exists (select 1 from m4_entidade_categorias c
                    where c.entidade_id = (_cb->>'banco_entidade_id')::uuid and c.categoria = 'financeira') then
      raise exception 'Escolha um banco do cadastro.';
    end if;
    if nullif(_cb->>'agencia','') is null or nullif(_cb->>'conta','') is null then
      raise exception 'Para TED, informe agência e conta.';
    end if;
  end if;
  if nullif(_cb->>'banco_entidade_id','') is not null
     or exists (select 1 from jsonb_array_elements(_pix) k where nullif(trim(k->>'pix_chave'),'') is not null) then
    update m4_pessoa_contas_bancarias set principal = false where parte_id = _parte and empresa_id = _u.empresa_id and principal;
  end if;
  if nullif(_cb->>'banco_entidade_id','') is not null then
    insert into m4_pessoa_contas_bancarias (parte_id, empresa_id, vinculo_id, banco_entidade_id, agencia, agencia_digito,
                                            conta, conta_digito, tipo_conta, principal, criado_por)
    values (_parte, _u.empresa_id, _vinc, (_cb->>'banco_entidade_id')::uuid, nullif(_cb->>'agencia',''),
            nullif(_cb->>'agencia_digito',''), nullif(_cb->>'conta',''), nullif(_cb->>'conta_digito',''),
            nullif(_cb->>'tipo_conta',''), true, _uid);
    _primeira := false;
  end if;
  for _k in select * from jsonb_array_elements(_pix) loop
    continue when nullif(trim(_k->>'pix_chave'),'') is null;
    insert into m4_pessoa_contas_bancarias (parte_id, empresa_id, vinculo_id, pix_tipo, pix_chave, principal, criado_por)
    values (_parte, _u.empresa_id, _vinc, _k->>'pix_tipo', trim(_k->>'pix_chave'), _primeira, _uid);
    _primeira := false;
  end loop;

  return jsonb_build_object('vinculo_id', _vinc, 'matricula', _matricula, 'situacao', _situacao,
                            'faltam', to_jsonb(_faltam), 'avisos', to_jsonb(_avisos), 'pessoa_nova', _parte_nova);
end $function$;
