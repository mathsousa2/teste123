-- O CHECK conhecia oito nomes, todos de locação. A lista de campos válidos é o
-- `legal_gabaritos`, e um CHECK não pode consultar outra tabela — então a
-- validação desce para a função que já é a única porta de escrita.
alter table public.legal_campos
  drop constraint if exists legal_campos_campo_ck;

CREATE OR REPLACE FUNCTION public.legal_worker_campo(_contrato_id uuid, _campo text, _valor_texto text, _valor_num numeric, _valor_data date, _documento_id uuid, _pagina integer, _trecho text, _confianca text, _observacao text, _nao_encontrado boolean, _modelo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  achou boolean;
  alvo  text;
  igual boolean;
begin
  -- O campo tem de estar no gabarito ATIVO da categoria DESTA cadeia. Substitui
  -- o antigo `legal_campos_campo_ck`, que listava oito nomes de locação e
  -- recusava os onze do IPTU. Isto é mais estrito que o CHECK era: ele aceitaria
  -- `aluguel_mensal` numa cadeia de IPTU; o gabarito não aceita.
  if not exists (
    select 1
      from public.legal_contratos c
      join public.legal_gabaritos g on g.perfil = c.perfil and g.ativo
     where c.id = _contrato_id and g.campo = _campo
  ) then
    raise exception 'campo "%" nao existe no gabarito da categoria desta cadeia', _campo;
  end if;

  if not _nao_encontrado then
    -- o documento tem de ser DESTA cadeia
    if not exists (select 1 from public.legal_documentos d
                    where d.id = _documento_id and d.contrato_id = _contrato_id) then
      raise exception 'documento % nao pertence a cadeia %', _documento_id, _contrato_id;
    end if;

    alvo := regexp_replace(lower(coalesce(_trecho,'')), '[^[:alnum:]]', '', 'g');
    if length(alvo) < 12 then
      raise exception 'trecho curto demais para servir de citacao (% caracteres uteis)', length(alvo);
    end if;

    -- REGRA 2 verificada no banco: o trecho precisa EXISTIR na pagina citada.
    select position(alvo in regexp_replace(lower(p.texto), '[^[:alnum:]]', '', 'g')) > 0
      into achou
      from public.legal_paginas p
     where p.documento_id = _documento_id and p.pagina = _pagina;

    if achou is null then
      raise exception 'pagina % do documento % nao existe', _pagina, _documento_id;
    end if;
    if not achou then
      raise exception 'o trecho citado nao aparece na pagina % do documento %', _pagina, _documento_id;
    end if;
  end if;

  -- 31/08/2026 — A CONFERENCIA E SOBRE O VALOR E A CITACAO, NAO SOBRE A EXTRACAO.
  -- Ate hoje toda releitura zerava conferido_em, mesmo devolvendo exatamente a
  -- mesma coisa. Com 16 de 16 campos conferidos, qualquer mexida no leitor
  -- custava as 16 conferencias de volta — e era isso que travava a data do
  -- fecho, o parecer em duas passadas e a carencia como faixa de zero.
  -- Os SETE campos abaixo sao os que a pessoa de fato conferiu. `confianca`,
  -- `observacao` e `modelo` sao metadados da extracao: mudam sem zerar nada.
  select (c.valor_texto    is not distinct from _valor_texto
      and c.valor_num      is not distinct from _valor_num
      and c.valor_data     is not distinct from _valor_data
      and c.nao_encontrado is not distinct from coalesce(_nao_encontrado, false)
      and c.documento_id   is not distinct from (case when _nao_encontrado then null else _documento_id end)
      and c.pagina         is not distinct from (case when _nao_encontrado then null else _pagina end)
      and c.trecho         is not distinct from (case when _nao_encontrado then null else _trecho end))
    into igual
    from public.legal_campos c
   where c.contrato_id = _contrato_id and c.campo = _campo;
  igual := coalesce(igual, false);

  insert into public.legal_campos (
    contrato_id, campo, valor_texto, valor_num, valor_data, nao_encontrado,
    documento_id, pagina, trecho, confianca, observacao, modelo, extraido_em)
  values (
    _contrato_id, _campo, _valor_texto, _valor_num, _valor_data, coalesce(_nao_encontrado,false),
    case when _nao_encontrado then null else _documento_id end,
    case when _nao_encontrado then null else _pagina end,
    case when _nao_encontrado then null else _trecho end,
    _confianca, _observacao, _modelo, now())
  on conflict (contrato_id, campo) do update set
    valor_texto = excluded.valor_texto, valor_num = excluded.valor_num,
    valor_data = excluded.valor_data, nao_encontrado = excluded.nao_encontrado,
    documento_id = excluded.documento_id, pagina = excluded.pagina,
    trecho = excluded.trecho, confianca = excluded.confianca,
    observacao = excluded.observacao, modelo = excluded.modelo,
    extraido_em = now(),
    conferido_em     = case when igual then legal_campos.conferido_em     else null end,
    conferido_por    = case when igual then legal_campos.conferido_por    else null end,
    valor_confirmado = case when igual then legal_campos.valor_confirmado else null end;
end $function$;