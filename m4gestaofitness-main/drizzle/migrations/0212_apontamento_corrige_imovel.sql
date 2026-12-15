-- 0212 — Apontamento do imóvel (Gustavo 10/12, decisão A): quando um documento do M4 Acordo diz uma coisa e a ficha
-- do imóvel diz outra, o servidor abre um apontamento com correcao {tipo:'imovel_campo', imovel_id, coluna, valor,
-- origem}. «Corrigir» grava o valor do documento na ficha (o principal grava o endereço em m4_unidades, onde ele
-- mora) com o selo de origem, e guarda o «antes». Só colunas da lista abaixo.
-- CREATE OR REPLACE com a mesma assinatura (a ACL fica: só service_role). Corpo da 0203 + o ramo novo.
-- Reversível: voltar ao corpo da 0203.
CREATE OR REPLACE FUNCTION public.m4_apontamento_decidir(_uid uuid, _id uuid, _saida text, _motivo text, _vale_ate date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.m4_apontamentos; _antes jsonb; _depois jsonb; _ult public.m4_unidade_contratos; _novo uuid;
        _im public.m4_unidade_imoveis; _col text; _tipo text; _end boolean;
begin
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  if not (public.has_role(_uid, 'admin'::public.app_role) or public.has_role(_uid, 'diretor'::public.app_role)) then
    raise exception 'so a direcao decide um apontamento';
  end if;

  select * into a from public.m4_apontamentos where id = _id for update;
  if not found then raise exception 'apontamento nao encontrado'; end if;
  if not (a.estado = 'aberto' or (a.estado = 'nao_corrigido' and a.vale_ate is not null and a.vale_ate < current_date)) then
    raise exception 'este apontamento ja foi decidido';
  end if;

  if _saida = 'nao_corrigir' then
    if char_length(btrim(coalesce(_motivo, ''))) < 12 then
      raise exception 'o motivo e obrigatorio (12 caracteres ou mais)';
    end if;
    update public.m4_apontamentos
       set estado = 'nao_corrigido', motivo = btrim(_motivo), vale_ate = _vale_ate,
           decidido_por = _uid, decidido_em = now()
     where id = _id;
    return;
  end if;

  if _saida <> 'corrigir' then raise exception 'saida desconhecida: %', _saida; end if;
  if a.correcao is null then raise exception 'este apontamento nao diz o que corrigir'; end if;

  if a.correcao->>'tipo' = 'unidade_contrato' then
    select * into _ult from public.m4_unidade_contratos
     where unidade_id = a.unidade_id order by inicio desc nulls last, criado_em desc limit 1;
    _antes := case when _ult.id is null then null else to_jsonb(_ult) end;
    insert into public.m4_unidade_contratos (
      unidade_id, inicio, ate, royalties_tipo, royalties_valor, royalties_dia,
      fundo_tipo, fundo_valor, fundo_dia, reajuste_indice, reajuste_mes, criado_por)
    values (
      a.unidade_id, _ult.inicio, _ult.ate,
      coalesce(a.correcao->'campos'->>'royalties_tipo', _ult.royalties_tipo),
      coalesce((a.correcao->'campos'->>'royalties_valor')::numeric, _ult.royalties_valor),
      coalesce((a.correcao->'campos'->>'royalties_dia')::smallint, _ult.royalties_dia),
      coalesce(a.correcao->'campos'->>'fundo_tipo', _ult.fundo_tipo),
      coalesce((a.correcao->'campos'->>'fundo_valor')::numeric, _ult.fundo_valor),
      coalesce((a.correcao->'campos'->>'fundo_dia')::smallint, _ult.fundo_dia),
      _ult.reajuste_indice, _ult.reajuste_mes, _uid)
    returning id into _novo;
    select to_jsonb(c) into _depois from public.m4_unidade_contratos c where c.id = _novo;
  elsif a.correcao->>'tipo' = 'unidade_endereco' then
    select jsonb_build_object('cep', u.cep, 'logradouro', u.logradouro, 'numero', u.numero,
                              'complemento', u.complemento, 'bairro', u.bairro, 'cidade', u.cidade, 'uf', u.uf)
      into _antes from public.m4_unidades u where u.id = a.unidade_id;
    update public.m4_unidades u set
      cep = coalesce(a.correcao->'campos'->>'cep', u.cep),
      logradouro = coalesce(a.correcao->'campos'->>'logradouro', u.logradouro),
      numero = coalesce(a.correcao->'campos'->>'numero', u.numero),
      bairro = coalesce(a.correcao->'campos'->>'bairro', u.bairro),
      cidade = coalesce(a.correcao->'campos'->>'cidade', u.cidade),
      uf = coalesce(a.correcao->'campos'->>'uf', u.uf),
      atualizado_em = now()
     where u.id = a.unidade_id;
    _depois := a.correcao->'campos';
  elsif a.correcao->>'tipo' = 'imovel_campo' then
    _col := a.correcao->>'coluna';
    _tipo := case _col
      when 'proprietario' then 'text' when 'matricula' then 'text' when 'cartorio' then 'text' when 'iptu_sql' then 'text'
      when 'area_construida_m2' then 'numeric' when 'area_terreno_m2' then 'numeric'
      when 'numero' then 'text' when 'bairro' then 'text' when 'cep' then 'text' end;
    if _tipo is null then raise exception 'coluna do imovel nao corrigivel: %', _col; end if;
    select * into _im from public.m4_unidade_imoveis where id = (a.correcao->>'imovel_id')::uuid and unidade_id = a.unidade_id for update;
    if not found then raise exception 'imovel do apontamento nao encontrado'; end if;
    _end := _col in ('numero', 'bairro', 'cep') and _im.mesmo_endereco_da_unidade;
    if _end then
      execute format('select to_jsonb(u.%I) from public.m4_unidades u where u.id = $1', _col) into _antes using a.unidade_id;
      execute format('update public.m4_unidades set %I = $1, atualizado_em = now() where id = $2', _col)
        using a.correcao->>'valor', a.unidade_id;
    else
      execute format('select to_jsonb(i.%I) from public.m4_unidade_imoveis i where i.id = $1', _col) into _antes using _im.id;
      execute format('update public.m4_unidade_imoveis set %I = ($1)::%s where id = $2', _col, _tipo)
        using a.correcao->>'valor', _im.id;
    end if;
    update public.m4_unidade_imoveis
       set origens = origens || jsonb_build_object(_col, coalesce(a.correcao->'origem', '{}'::jsonb)), atualizado_em = now()
     where id = _im.id;
    _antes := jsonb_build_object(_col, _antes);
    _depois := jsonb_build_object(_col, a.correcao->'valor');
  else
    raise exception 'tipo de correcao desconhecido: %', a.correcao->>'tipo';
  end if;

  update public.m4_apontamentos
     set estado = 'corrigido', antes = _antes, depois = _depois,
         decidido_por = _uid, decidido_em = now(), motivo = nullif(btrim(coalesce(_motivo, '')), '')
   where id = _id;
end $function$;
