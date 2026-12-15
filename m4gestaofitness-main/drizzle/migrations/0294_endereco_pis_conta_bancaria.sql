-- 0294 · Endereço e PIS obrigatórios para todos (D-79) e conta bancária / chave Pix do colaborador (D-80).
-- Aditiva: tabela nova (RLS), 1 linha nova e 1 ajuste em m4_documentos_exigidos, m4_admitir com a MESMA assinatura.
-- O banco é a ficha do cadastro único (entidades_juridicas, categoria «financeira», obra 3) — sem lista no código.

-- 1) Obrigatórios (D-79): RG/CPF, PIS e endereço para TODOS os vínculos; conta para receber também (D-81).
alter table public.m4_pessoa_documentos drop constraint if exists m4_pessoa_documentos_tipo_check;
alter table public.m4_pessoa_documentos add constraint m4_pessoa_documentos_tipo_check check (tipo in
  ('rg_cpf','pis','aso_admissional','aso_periodico','aso_demissional','cref','comprovante_residencia','ctps','conta_bancaria','contrato','outro'));
alter table public.m4_documentos_exigidos drop constraint if exists m4_documentos_exigidos_tipo_check;
alter table public.m4_documentos_exigidos add constraint m4_documentos_exigidos_tipo_check check (tipo in
  ('rg_cpf','pis','aso_admissional','aso_periodico','aso_demissional','cref','comprovante_residencia','ctps','conta_bancaria','contrato','outro'));
insert into public.m4_documentos_exigidos (tipo, obrigatorio, tipos_vinculo, so_se_cargo_exige_cref)
select 'conta_bancaria', true, null, false
 where not exists (select 1 from public.m4_documentos_exigidos where tipo = 'conta_bancaria' and empresa_id is null);
update public.m4_documentos_exigidos set tipos_vinculo = null where tipo = 'pis' and empresa_id is null;
insert into public.m4_documentos_exigidos (tipo, obrigatorio, tipos_vinculo, so_se_cargo_exige_cref)
select 'comprovante_residencia', true, null, false
 where not exists (select 1 from public.m4_documentos_exigidos where tipo = 'comprovante_residencia' and empresa_id is null);

-- 2) Conta para receber e chave Pix (D-80). Uma pessoa pode ter mais de uma; a principal é a que a folha usa.
create table if not exists public.m4_pessoa_contas_bancarias (
  id uuid primary key default gen_random_uuid(),
  parte_id uuid not null references public.entidades_juridicas(id),
  empresa_id text references public.m4_empresas(id),
  vinculo_id uuid references public.m4_vinculos(id),
  banco_entidade_id uuid references public.entidades_juridicas(id),
  agencia text,
  agencia_digito text,
  conta text,
  conta_digito text,
  tipo_conta text check (tipo_conta is null or tipo_conta in ('corrente','poupanca','salario','pagamento')),
  pix_tipo text check (pix_tipo is null or pix_tipo in ('cpf','cnpj','email','celular','aleatoria')),
  pix_chave text,
  principal boolean not null default true,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  constraint m4_pessoa_contas_algum_meio check (banco_entidade_id is not null or pix_chave is not null),
  constraint m4_pessoa_contas_ted_completa check (banco_entidade_id is null or (agencia is not null and conta is not null))
);
create index if not exists m4_pessoa_contas_parte on public.m4_pessoa_contas_bancarias (parte_id);
alter table public.m4_pessoa_contas_bancarias enable row level security;
revoke all on public.m4_pessoa_contas_bancarias from anon;
drop policy if exists m4_pessoa_contas_ler on public.m4_pessoa_contas_bancarias;
create policy m4_pessoa_contas_ler on public.m4_pessoa_contas_bancarias for select to authenticated using (
  public.m4_pode_ver_parte(auth.uid(), parte_id) and (
    (empresa_id is not null and public.m4_admin_cliente(auth.uid(), empresa_id))
    or (vinculo_id is not null and public.m4_pode_ver_vinculo(auth.uid(), vinculo_id))
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.parte_id = m4_pessoa_contas_bancarias.parte_id)
  )
);
comment on table public.m4_pessoa_contas_bancarias is 'Conta (TED) e chave Pix do colaborador para receber. Banco = ficha do cadastro único (categoria financeira). Escrita só pela admissão (m4_admitir). D-80.';

-- 3) A admissão confere o endereço e grava a conta/Pix.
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
      when 'conta_bancaria' then (_cb is not null and (nullif(_cb->>'banco_entidade_id','') is not null or nullif(_cb->>'pix_chave','') is not null))
                                 or exists (select 1 from m4_pessoa_contas_bancarias c where c.parte_id = _parte and c.empresa_id = _u.empresa_id and c.ativo)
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

  -- Conta para receber (TED) e/ou chave Pix (D-80). O banco vem do cadastro único (categoria «financeira»).
  if _cb is not null and (nullif(_cb->>'banco_entidade_id','') is not null or nullif(_cb->>'pix_chave','') is not null) then
    if nullif(_cb->>'banco_entidade_id','') is not null and not exists (
         select 1 from m4_entidade_categorias c where c.entidade_id = (_cb->>'banco_entidade_id')::uuid and c.categoria = 'financeira') then
      raise exception 'Escolha um banco do cadastro.';
    end if;
    if nullif(_cb->>'banco_entidade_id','') is not null and (nullif(_cb->>'agencia','') is null or nullif(_cb->>'conta','') is null) then
      raise exception 'Para TED, informe agência e conta.';
    end if;
    if nullif(_cb->>'pix_chave','') is not null and nullif(_cb->>'pix_tipo','') is null then
      raise exception 'Informe o tipo da chave Pix.';
    end if;
    update m4_pessoa_contas_bancarias set principal = false where parte_id = _parte and empresa_id = _u.empresa_id and principal;
    insert into m4_pessoa_contas_bancarias (parte_id, empresa_id, vinculo_id, banco_entidade_id, agencia, agencia_digito,
                                            conta, conta_digito, tipo_conta, pix_tipo, pix_chave, principal, criado_por)
    values (_parte, _u.empresa_id, _vinc, nullif(_cb->>'banco_entidade_id','')::uuid, nullif(_cb->>'agencia',''),
            nullif(_cb->>'agencia_digito',''), nullif(_cb->>'conta',''), nullif(_cb->>'conta_digito',''),
            nullif(_cb->>'tipo_conta',''), nullif(_cb->>'pix_tipo',''), nullif(trim(_cb->>'pix_chave'),''), true, _uid);
  end if;

  return jsonb_build_object('vinculo_id', _vinc, 'matricula', _matricula, 'situacao', _situacao,
                            'faltam', to_jsonb(_faltam), 'avisos', to_jsonb(_avisos), 'pessoa_nova', _parte_nova);
end $function$;
