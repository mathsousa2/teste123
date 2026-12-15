-- 0292 · Documento obrigatório = DADOS preenchidos por quem admite; o arquivo é opcional (D-76).
-- PIS e CTPS passam a ser obrigatórios (D-77); ASO «inapto» só avisa, não bloqueia (D-78).
-- Aditiva: colunas novas, tipo novo «pis» nos CHECKs, 2 linhas em m4_documentos_exigidos e a função
-- m4_admitir reescrita com a MESMA assinatura (CREATE OR REPLACE preserva a ACL).

-- 1) Tipo «pis» nos dois CHECKs.
alter table public.m4_pessoa_documentos drop constraint if exists m4_pessoa_documentos_tipo_check;
alter table public.m4_pessoa_documentos add constraint m4_pessoa_documentos_tipo_check check (tipo in
  ('rg_cpf','pis','aso_admissional','aso_periodico','aso_demissional','cref','comprovante_residencia','ctps','contrato','outro'));
alter table public.m4_documentos_exigidos drop constraint if exists m4_documentos_exigidos_tipo_check;
alter table public.m4_documentos_exigidos add constraint m4_documentos_exigidos_tipo_check check (tipo in
  ('rg_cpf','pis','aso_admissional','aso_periodico','aso_demissional','cref','comprovante_residencia','ctps','contrato','outro'));

-- 2) Os dados de cada documento (ASO, CREF…). O arquivo (coluna `arquivo`, já existente) é opcional.
alter table public.m4_pessoa_documentos
  add column if not exists numero text,
  add column if not exists uf text,
  add column if not exists categoria text,
  add column if not exists data_documento date,
  add column if not exists resultado text,
  add column if not exists medico text;
alter table public.m4_pessoa_documentos drop constraint if exists m4_pessoa_documentos_resultado_check;
alter table public.m4_pessoa_documentos add constraint m4_pessoa_documentos_resultado_check
  check (resultado is null or resultado in ('apto','inapto'));
comment on column public.m4_pessoa_documentos.numero is 'Número do documento (ex.: CREF). D-76: obrigatório é o dado; o arquivo é opcional.';
comment on column public.m4_pessoa_documentos.resultado is 'ASO: apto ou inapto. Inapto só avisa (D-78).';

-- 3) CTPS digital (hoje a carteira é o CPF; a de papel tem número e série).
alter table public.m4_pessoas add column if not exists ctps_digital boolean not null default false;

-- 4) PIS e CTPS obrigatórios (D-77): PIS para CLT, estágio e aprendiz; CTPS para CLT e aprendiz (estágio não tem carteira assinada).
insert into public.m4_documentos_exigidos (tipo, obrigatorio, tipos_vinculo, so_se_cargo_exige_cref)
select 'pis', true, array['clt','estagio','jovem_aprendiz'], false
 where not exists (select 1 from public.m4_documentos_exigidos where tipo = 'pis' and empresa_id is null);
insert into public.m4_documentos_exigidos (tipo, obrigatorio, tipos_vinculo, so_se_cargo_exige_cref)
select 'ctps', true, array['clt','jovem_aprendiz'], false
 where not exists (select 1 from public.m4_documentos_exigidos where tipo = 'ctps' and empresa_id is null);

-- 5) A admissão confere DADOS, não caixinha «entregue».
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
      else exists (select 1 from jsonb_array_elements(_docs) x where x->>'tipo' = _req.tipo)
    end) then _faltam := _faltam || _req.tipo; end if;
  end loop;
  if _aso->>'resultado' = 'inapto' then _avisos := _avisos || 'aso_inapto'::text; end if;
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

  -- Uma linha por documento com dado (ASO, CREF…); o arquivo fica para o anexo opcional.
  for _doc in select * from jsonb_array_elements(_docs) loop
    insert into m4_pessoa_documentos (parte_id, empresa_id, vinculo_id, tipo, numero, uf, categoria, data_documento,
                                      resultado, medico, validade, observacao, criado_por)
    values (_parte, _u.empresa_id, _vinc, _doc->>'tipo', nullif(_doc->>'numero',''), nullif(upper(_doc->>'uf'),''),
            nullif(_doc->>'categoria',''), nullif(_doc->>'data_documento','')::date, nullif(_doc->>'resultado',''),
            nullif(_doc->>'medico',''), nullif(_doc->>'validade','')::date, nullif(_doc->>'observacao',''), _uid);
  end loop;

  return jsonb_build_object('vinculo_id', _vinc, 'matricula', _matricula, 'situacao', _situacao,
                            'faltam', to_jsonb(_faltam), 'avisos', to_jsonb(_avisos), 'pessoa_nova', _parte_nova);
end $function$;
