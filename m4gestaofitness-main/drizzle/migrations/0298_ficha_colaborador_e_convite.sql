-- 0298 · Ficha do colaborador (completar o cadastro) e convite só para o login (D-88, D-89).
-- (1) m4_completar_cadastro: quem admite na unidade ou administra o cliente completa/corrige os dados da pessoa,
--     a raça/cor, as contas (inclui e desativa — nunca apaga) e ASO/CREF; recalcula o que falta (regra única, D-87).
-- (2) Convite a partir do vínculo: m4_cadastros.vinculo_id; ao aceitar, a conta se liga ao vínculo e à pessoa
--     (não cria vínculo novo). Sem vinculo_id, o convite antigo segue igual.
-- Aditiva; m4_cadastro_ativar com a mesma assinatura (ACL fica).

alter table public.m4_cadastros add column if not exists vinculo_id uuid references public.m4_vinculos(id);
alter table public.m4_cadastros drop constraint if exists m4_cadastros_tipo_vinculo_check;
alter table public.m4_cadastros add constraint m4_cadastros_tipo_vinculo_check
  check (tipo_vinculo = any (array['clt','pj','mei','estagio','jovem_aprendiz','autonomo','terceirizado','socio']));

create or replace function public.m4_completar_cadastro(_vinculo uuid, _d jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _v record;
  _p jsonb := coalesce(_d->'pessoa', '{}'::jsonb);
  _cb jsonb := _d->'nova_conta';
  _pix jsonb := coalesce(_d->'novas_chaves_pix', '[]'::jsonb);
  _k jsonb;
  _doc jsonb;
  _faltam text[];
  _sit text;
begin
  if _uid is null then raise exception 'Entre no M4.'; end if;
  if not public.m4_pode_anexar(_vinculo) then raise exception 'Completar o cadastro é de quem admite nesta unidade ou administra o cliente.'; end if;
  select id, parte_id, empresa_id, situacao into _v from m4_vinculos where id = _vinculo;

  -- Pessoa: só as chaves enviadas mudam ("" apaga o campo opcional).
  if _p ? 'pis' and nullif(regexp_replace(_p->>'pis','\D','','g'),'') !~ '^\d{11}$' then raise exception 'O PIS tem 11 números.'; end if;
  if _p ? 'cep' and nullif(regexp_replace(_p->>'cep','\D','','g'),'') !~ '^\d{8}$' then raise exception 'O CEP tem 8 números.'; end if;
  if (_p ? 'uf' and nullif(trim(_p->>'uf'),'') !~ '^[A-Za-z]{2}$') or (_p ? 'rg_uf' and nullif(trim(_p->>'rg_uf'),'') !~ '^[A-Za-z]{2}$') then
    raise exception 'A UF tem 2 letras.';
  end if;
  if _p <> '{}'::jsonb then
    insert into m4_pessoas (parte_id, atualizado_por) values (_v.parte_id, _uid) on conflict (parte_id) do nothing;
    update m4_pessoas set
      nascimento = case when _p ? 'nascimento' then nullif(_p->>'nascimento','')::date else nascimento end,
      celular = case when _p ? 'celular' then nullif(trim(_p->>'celular'),'') else celular end,
      email = case when _p ? 'email' then nullif(lower(trim(_p->>'email')),'') else email end,
      escolaridade = case when _p ? 'escolaridade' then nullif(_p->>'escolaridade','') else escolaridade end,
      rg_numero = case when _p ? 'rg_numero' then nullif(trim(_p->>'rg_numero'),'') else rg_numero end,
      rg_orgao = case when _p ? 'rg_orgao' then nullif(trim(_p->>'rg_orgao'),'') else rg_orgao end,
      rg_uf = case when _p ? 'rg_uf' then nullif(upper(trim(_p->>'rg_uf')),'') else rg_uf end,
      rg_emissao = case when _p ? 'rg_emissao' then nullif(_p->>'rg_emissao','')::date else rg_emissao end,
      pis = case when _p ? 'pis' then nullif(regexp_replace(_p->>'pis','\D','','g'),'') else pis end,
      ctps_digital = case when _p ? 'ctps_digital' then coalesce((_p->>'ctps_digital')::boolean, false) else ctps_digital end,
      ctps_numero = case when _p ? 'ctps_numero' then nullif(trim(_p->>'ctps_numero'),'') else ctps_numero end,
      ctps_serie = case when _p ? 'ctps_serie' then nullif(trim(_p->>'ctps_serie'),'') else ctps_serie end,
      cep = case when _p ? 'cep' then nullif(regexp_replace(_p->>'cep','\D','','g'),'') else cep end,
      logradouro = case when _p ? 'logradouro' then nullif(trim(_p->>'logradouro'),'') else logradouro end,
      numero = case when _p ? 'numero' then nullif(trim(_p->>'numero'),'') else numero end,
      complemento = case when _p ? 'complemento' then nullif(trim(_p->>'complemento'),'') else complemento end,
      bairro = case when _p ? 'bairro' then nullif(trim(_p->>'bairro'),'') else bairro end,
      cidade = case when _p ? 'cidade' then nullif(trim(_p->>'cidade'),'') else cidade end,
      uf = case when _p ? 'uf' then nullif(upper(trim(_p->>'uf')),'') else uf end,
      emergencia_nome = case when _p ? 'emergencia_nome' then nullif(trim(_p->>'emergencia_nome'),'') else emergencia_nome end,
      emergencia_parentesco = case when _p ? 'emergencia_parentesco' then nullif(trim(_p->>'emergencia_parentesco'),'') else emergencia_parentesco end,
      emergencia_telefone = case when _p ? 'emergencia_telefone' then nullif(trim(_p->>'emergencia_telefone'),'') else emergencia_telefone end,
      atualizado_em = now(), atualizado_por = _uid
    where parte_id = _v.parte_id;
  end if;

  if nullif(_d->>'raca_cor','') is not null then
    insert into m4_pessoa_sensiveis (parte_id, empresa_id, raca_cor, registrado_por)
    values (_v.parte_id, _v.empresa_id, _d->>'raca_cor', _uid)
    on conflict (parte_id, empresa_id) do update set raca_cor = excluded.raca_cor, declarado_em = now(), registrado_por = excluded.registrado_por;
  end if;

  -- Contas: desativar (nunca apagar) e incluir.
  if jsonb_typeof(_d->'desativar_contas') = 'array' then
    update m4_pessoa_contas_bancarias set ativo = false, principal = false
     where parte_id = _v.parte_id and empresa_id = _v.empresa_id
       and id in (select (x)::uuid from jsonb_array_elements_text(_d->'desativar_contas') x);
  end if;
  if nullif(_cb->>'banco_entidade_id','') is not null then
    if not exists (select 1 from m4_entidade_categorias c where c.entidade_id = (_cb->>'banco_entidade_id')::uuid and c.categoria = 'financeira') then
      raise exception 'Escolha um banco do cadastro.';
    end if;
    if nullif(_cb->>'agencia','') is null or nullif(_cb->>'conta','') is null then raise exception 'Para TED, informe agência e conta.'; end if;
    insert into m4_pessoa_contas_bancarias (parte_id, empresa_id, vinculo_id, banco_entidade_id, agencia, agencia_digito, conta, conta_digito, tipo_conta, principal, criado_por)
    values (_v.parte_id, _v.empresa_id, _vinculo, (_cb->>'banco_entidade_id')::uuid, nullif(_cb->>'agencia',''), nullif(_cb->>'agencia_digito',''),
            nullif(_cb->>'conta',''), nullif(_cb->>'conta_digito',''), nullif(_cb->>'tipo_conta',''), false, _uid);
  end if;
  if jsonb_typeof(_pix) <> 'array' or jsonb_array_length(_pix) > 5 then raise exception 'Até 5 chaves Pix por vez.'; end if;
  for _k in select * from jsonb_array_elements(_pix) loop
    continue when nullif(trim(_k->>'pix_chave'),'') is null;
    if nullif(_k->>'pix_tipo','') is null then raise exception 'Informe o tipo da chave Pix.'; end if;
    if exists (select 1 from m4_pessoa_contas_bancarias c where c.parte_id = _v.parte_id and c.empresa_id = _v.empresa_id and c.ativo
                and lower(trim(c.pix_chave)) = lower(trim(_k->>'pix_chave'))) then
      raise exception 'A chave Pix % já está cadastrada.', trim(_k->>'pix_chave');
    end if;
    insert into m4_pessoa_contas_bancarias (parte_id, empresa_id, vinculo_id, pix_tipo, pix_chave, principal, criado_por)
    values (_v.parte_id, _v.empresa_id, _vinculo, _k->>'pix_tipo', trim(_k->>'pix_chave'), false, _uid);
  end loop;
  -- Principal: a TED ativa mais antiga, senão a 1ª chave ativa; só se nenhuma ativa for principal.
  if not exists (select 1 from m4_pessoa_contas_bancarias where parte_id = _v.parte_id and empresa_id = _v.empresa_id and ativo and principal) then
    update m4_pessoa_contas_bancarias set principal = true where id = (
      select id from m4_pessoa_contas_bancarias where parte_id = _v.parte_id and empresa_id = _v.empresa_id and ativo
       order by (banco_entidade_id is null), criado_em limit 1);
  end if;

  -- ASO e CREF: cada envio é uma linha nova (histórico); vale a mais recente.
  for _doc in select * from jsonb_array_elements(coalesce(_d->'documentos','[]'::jsonb)) loop
    if _doc->>'tipo' not in ('aso_admissional','aso_periodico','cref') then raise exception 'Documento % não se completa aqui.', _doc->>'tipo'; end if;
    insert into m4_pessoa_documentos (parte_id, empresa_id, vinculo_id, tipo, numero, uf, categoria, data_documento, resultado, medico, validade, criado_por)
    values (_v.parte_id, _v.empresa_id, _vinculo, _doc->>'tipo', nullif(_doc->>'numero',''), nullif(upper(_doc->>'uf'),''), nullif(_doc->>'categoria',''),
            nullif(_doc->>'data_documento','')::date, nullif(_doc->>'resultado',''), nullif(_doc->>'medico',''), nullif(_doc->>'validade','')::date, _uid);
  end loop;

  _faltam := public.m4_pendencias_do_vinculo(_vinculo);
  if _v.situacao in ('ativo','aguardando_documentos') then
    _sit := case when cardinality(_faltam) = 0 then 'ativo' else 'aguardando_documentos' end;
    update m4_vinculos set situacao = _sit where id = _vinculo and situacao is distinct from _sit;
  else
    _sit := _v.situacao;
  end if;
  return jsonb_build_object('faltam', to_jsonb(_faltam), 'situacao', _sit);
end $$;
revoke execute on function public.m4_completar_cadastro(uuid, jsonb) from public, anon;
grant execute on function public.m4_completar_cadastro(uuid, jsonb) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.m4_cadastro_ativar(_cadastro uuid, _uid uuid, _celular text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c public.m4_cadastros;
  _at uuid;
  _parte uuid;
begin
  select * into c from public.m4_cadastros where id = _cadastro for update;
  if not found then raise exception 'cadastro não encontrado'; end if;
  if c.status <> 'convite_enviado' then raise exception 'convite já usado ou cancelado'; end if;
  if c.expira_em < now() then raise exception 'convite vencido'; end if;

  update public.profiles
     set display_name = c.nome,
         status = 'approved'::public.account_status,
         approved_at = coalesce(approved_at, now()),
         approved_by = coalesce(approved_by, c.criado_por),
         phone = coalesce(_celular, c.celular, phone)
   where id = _uid;
  if not found then raise exception 'perfil da conta nova não existe'; end if;

  if c.vinculo_id is not null then
    -- Convite do M4 Equipe (D-89): a conta se liga ao vínculo e à pessoa que já existem.
    update public.m4_vinculos set user_id = _uid where id = c.vinculo_id and user_id is null returning parte_id into _parte;
    if _parte is null then raise exception 'este vínculo já tem uma conta'; end if;
    update public.profiles set parte_id = coalesce(parte_id, _parte) where id = _uid;
  else
    insert into public.m4_vinculos (user_id, empresa_id, desde, contratante_unidade_id, tipo_vinculo)
    values (_uid, c.contratante_empresa_id, c.inicio, c.contratante_unidade_id, c.tipo_vinculo);
  end if;

  insert into public.m4_atuacoes (user_id, empresa_id, cargo, todas_unidades, criado_por)
  values (_uid, c.empresa_id, c.cargo, c.todas_unidades, c.criado_por)
  on conflict (user_id, empresa_id) do update
     set cargo = excluded.cargo, todas_unidades = excluded.todas_unidades
  returning id into _at;

  insert into public.m4_atuacao_unidades (atuacao_id, unidade_id)
  select _at, u from unnest(c.unidades) u
  on conflict do nothing;

  update public.m4_cadastros
     set status = 'ativo', user_id = _uid, aceito_em = now(), token_hash = null
   where id = _cadastro;
end $function$;
