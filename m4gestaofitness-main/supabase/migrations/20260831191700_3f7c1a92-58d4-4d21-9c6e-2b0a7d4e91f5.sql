-- Consolida as quatro mudancas aplicadas direto no banco de producao entre
-- 29/08/2026 e 31/08/2026, que nunca viraram migration:
--   29/08 - legal_faixas.mes_ordinal + as duas travas de forma (a terceira forma de degrau)
--   31/08 - a conferencia sobrevive a releitura (legal_worker_campo, legal_worker_faixas)
--   31/08 - a data do fecho do documento (5 colunas em legal_documentos, a trava, a RPC,
--           e a ordem de leitura da cadeia)
--   31/08 - a medicao de custo do leitor (legal_ia_uso + legal_worker_uso)
-- Arquivo de recuperacao: leva o ESTADO ATUAL, uma vez. Nao ha estados intermediarios.
-- Tudo idempotente; nenhum comando toca em dado.

-- ── 29/08 — a terceira forma de degrau: a POSICAO NA SERIE ────────────────
alter table public.legal_faixas add column if not exists mes_ordinal int;

comment on column public.legal_faixas.mes_ordinal is
  'A terceira forma de degrau: a POSICAO NA SERIE, 1-based, contada do inicio da vigencia. "do 1o ao 3o mes" grava 1. So o comeco da faixa e gravado. A conversao para mes de pagamento e inicio + (N-1), SEM deslocamento de regime, porque a vigencia do cadastro ja marca meses de PAGAMENTO.';

alter table public.legal_faixas drop constraint if exists legal_faixas_ordinal_ck;
alter table public.legal_faixas add constraint legal_faixas_ordinal_ck
  check (mes_ordinal is null or (mes_ordinal >= 1 and mes_ordinal <= 600));

alter table public.legal_faixas drop constraint if exists legal_faixas_forma_ck;
alter table public.legal_faixas add constraint legal_faixas_forma_ck check (
     (vencimento is not null and referencia_ano is null     and referencia_mes is null     and mes_ordinal is null)
  or (vencimento is null     and referencia_ano is not null and referencia_mes is not null and mes_ordinal is null)
  or (vencimento is null     and referencia_ano is null     and referencia_mes is null     and mes_ordinal is not null)
);

-- ── 31/08 — a data do FECHO do documento, com citacao ─────────────────────
alter table public.legal_documentos
  add column if not exists data_documento date,
  add column if not exists data_pagina    int,
  add column if not exists data_trecho    text,
  add column if not exists data_modelo    text,
  add column if not exists data_em        timestamptz;

comment on column public.legal_documentos.data_documento is
  'A data DO FECHO do documento ("Sao Paulo, 01 de novembro de 2024"), logo antes das assinaturas — NAO a primeira data do texto. Medido em 31/08/2026: no contrato da ACADEMIA a primeira data e "8 de agosto de 1961" (transcricao do imovel), e ha ainda 11/11/2024, 22/02/2025 e 09/12/2009 antes do fecho, que esta na pagina 17 de 18.';

alter table public.legal_documentos drop constraint if exists legal_documentos_data_ck;
alter table public.legal_documentos add constraint legal_documentos_data_ck check (
     (data_documento is null and data_pagina is null and data_trecho is null)
  or (data_documento is not null
      and data_pagina is not null and data_pagina >= 1
      and length(btrim(data_trecho)) >= 12
      and data_documento between date '1900-01-01' and date '2100-12-31')
);

-- ── 31/08 — a medicao do custo do leitor ──────────────────────────────────
create table if not exists public.legal_ia_uso (
  id                   uuid primary key default gen_random_uuid(),
  contrato_id          uuid references public.legal_contratos(id) on delete set null,
  etapa                text not null,
  modelo               text not null,
  ok                   boolean not null,
  erro                 text,
  tokens_entrada       int,
  tokens_cache_escrita int,
  tokens_cache_leitura int,
  tokens_saida         int,
  duracao_ms           int,
  documentos           int,
  paginas              int,
  caracteres           int,
  criado_em            timestamptz not null default now()
);

comment on table public.legal_ia_uso is
  'Consumo real de cada chamada ao modelo no M4 Legal. Ate 31/08/2026 o uso do leitor so ia para o log da Fly e sumia — e o leitor e a peca de IA mais cara do sistema (23 paginas de contrato por leitura). Uma linha por CHAMADA, nao por cadeia: quando o parecer em duas passadas existir, serao duas linhas por releitura.';

alter table public.legal_ia_uso drop constraint if exists legal_ia_uso_etapa_ck;
alter table public.legal_ia_uso add constraint legal_ia_uso_etapa_ck
  check (etapa in ('extracao','parecer'));

create index if not exists legal_ia_uso_tempo    on public.legal_ia_uso (criado_em desc);
create index if not exists legal_ia_uso_contrato on public.legal_ia_uso (contrato_id, criado_em desc);

alter table public.legal_ia_uso enable row level security;
drop policy if exists legal_ia_uso_admin on public.legal_ia_uso;
create policy legal_ia_uso_admin on public.legal_ia_uso
  for all using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));

-- ── as cinco funcoes, copiadas do banco com pg_get_functiondef ────────────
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
end $function$
;

CREATE OR REPLACE FUNCTION public.legal_worker_faixas(_contrato_id uuid, _faixas jsonb, _modelo text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  f       jsonb;
  n       int := 0;
  alvo    text;
  achou   boolean;
  _doc    uuid;
  _venc   date;
  _ano    int;
  _mes    int;
  _ord    int;
  _pag    int;
  antigas jsonb;
begin
  if jsonb_typeof(coalesce(_faixas, '[]'::jsonb)) <> 'array' then
    raise exception 'faixas precisa ser um array';
  end if;

  -- 31/08/2026 — a conferencia do degrau sobrevive a releitura, igual a dos
  -- campos. Aqui nao ha `on conflict`: a lista e apagada e reescrita inteira,
  -- entao a conferencia e guardada ANTES e devolvida DEPOIS, casada pela
  -- IDENTIDADE do degrau (forma, valor, documento, pagina e trecho) — nunca
  -- pela `ordem`, que e so a posicao no array e pode mudar sem o degrau mudar.
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into antigas
    from (select campo, vencimento, referencia_ano, referencia_mes, mes_ordinal, valor,
                 documento_id, pagina, trecho, conferido_em, conferido_por, valor_confirmado
            from public.legal_faixas
           where contrato_id = _contrato_id and conferido_em is not null) t;

  -- TUDO OU NADA. Meia lista de degraus nao parece meia lista: parece a lista
  -- inteira, e vira numero errado no DRE em silencio. O delete e os inserts
  -- estao na mesma transacao, entao qualquer raise devolve as faixas antigas.
  delete from public.legal_faixas where contrato_id = _contrato_id;

  for f in select value from jsonb_array_elements(coalesce(_faixas, '[]'::jsonb)) loop
    n := n + 1;

    -- o documento tem de ser DESTA cadeia
    select d.id into _doc
      from public.legal_documentos d
     where d.contrato_id = _contrato_id
       and d.id = nullif(f->>'documento_id','')::uuid;
    if _doc is null then
      raise exception 'faixa %: documento % nao pertence a cadeia %',
        n, coalesce(nullif(f->>'documento_id',''), '(vazio)'), _contrato_id;
    end if;

    _pag := nullif(f->>'pagina','')::int;
    if _pag is null then raise exception 'faixa %: sem pagina', n; end if;

    alvo := regexp_replace(lower(coalesce(f->>'trecho','')), '[^[:alnum:]]', '', 'g');
    if length(alvo) < 12 then
      raise exception 'faixa %: trecho curto demais para servir de citacao (% caracteres uteis)', n, length(alvo);
    end if;

    -- REGRA 2 verificada no BANCO, degrau por degrau.
    select position(alvo in regexp_replace(lower(p.texto), '[^[:alnum:]]', '', 'g')) > 0
      into achou
      from public.legal_paginas p
     where p.documento_id = _doc and p.pagina = _pag;

    if achou is null then
      raise exception 'faixa %: pagina % do documento % nao existe', n, _pag, _doc;
    end if;
    if not achou then
      raise exception 'faixa %: o trecho citado nao aparece na pagina % do documento %', n, _pag, _doc;
    end if;

    -- A forma vem do papel, e so UMA das TRES. Cada ramo zera as outras duas:
    -- as variaveis sobrevivem entre voltas do laco, e um ordinal esquecido da
    -- volta anterior viraria degrau errado sem ninguem ver.
    if coalesce(f->>'forma','') = 'vencimento' then
      _venc := nullif(f->>'vencimento','')::date; _ano := null; _mes := null; _ord := null;
      if _venc is null then raise exception 'faixa %: forma vencimento sem data', n; end if;
    elsif coalesce(f->>'forma','') = 'referencia' then
      _venc := null; _ord := null;
      _ano := nullif(f->>'referencia_ano','')::int;
      _mes := nullif(f->>'referencia_mes','')::int;
      if _ano is null or _mes is null then raise exception 'faixa %: forma referencia sem ano/mes', n; end if;
    elsif coalesce(f->>'forma','') = 'ordinal' then
      _venc := null; _ano := null; _mes := null;
      _ord := nullif(f->>'mes_ordinal','')::int;
      if _ord is null then raise exception 'faixa %: forma ordinal sem o numero do mes', n; end if;
      if _ord < 1 then raise exception 'faixa %: mes ordinal % nao existe (a serie comeca em 1)', n, _ord; end if;
    else
      raise exception 'faixa %: forma invalida (%)', n, coalesce(nullif(f->>'forma',''), 'vazia');
    end if;

    if nullif(f->>'valor','') is null then raise exception 'faixa %: sem valor', n; end if;

    -- a ORDEM e a posicao no array, nao um campo do modelo.
    insert into public.legal_faixas
      (contrato_id, ordem, campo, vencimento, referencia_ano, referencia_mes, mes_ordinal, valor,
       documento_id, pagina, trecho, confianca, observacao, modelo)
    values
      (_contrato_id, n, coalesce(nullif(f->>'campo',''), 'aluguel_mensal'),
       _venc, _ano, _mes, _ord, (f->>'valor')::numeric,
       _doc, _pag, f->>'trecho',
       nullif(f->>'confianca',''), nullif(f->>'observacao',''), _modelo);
  end loop;

  -- devolve a conferencia aos degraus que voltaram IDENTICOS
  update public.legal_faixas nova
     set conferido_em     = (a->>'conferido_em')::timestamptz,
         conferido_por    = nullif(a->>'conferido_por','')::uuid,
         valor_confirmado = nullif(a->>'valor_confirmado','')::numeric
    from jsonb_array_elements(antigas) a
   where nova.contrato_id    = _contrato_id
     and nova.campo          is not distinct from (a->>'campo')
     and nova.vencimento     is not distinct from nullif(a->>'vencimento','')::date
     and nova.referencia_ano is not distinct from nullif(a->>'referencia_ano','')::int
     and nova.referencia_mes is not distinct from nullif(a->>'referencia_mes','')::int
     and nova.mes_ordinal    is not distinct from nullif(a->>'mes_ordinal','')::int
     and nova.valor          = (a->>'valor')::numeric
     and nova.documento_id   is not distinct from nullif(a->>'documento_id','')::uuid
     and nova.pagina         is not distinct from nullif(a->>'pagina','')::int
     and nova.trecho         is not distinct from (a->>'trecho');

  update public.legal_contratos set faixas_aviso = null where id = _contrato_id;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.legal_worker_data_documento(_documento_id uuid, _data date, _pagina integer, _trecho text, _modelo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  achou      boolean;
  alvo       text;
  cad        uuid;
  d_contrato date;
  d_outro    date;
begin
  select d.contrato_id into cad from public.legal_documentos d where d.id = _documento_id;
  if cad is null then
    raise exception 'documento % nao existe', _documento_id;
  end if;

  -- REGRA 1: sem citacao, nao grava.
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

  update public.legal_documentos
     set data_documento = _data, data_pagina = _pagina, data_trecho = _trecho,
         data_modelo = _modelo, data_em = now()
   where id = _documento_id;

  -- O contrato principal e o documento MAIS ANTIGO da cadeia. Um aditivo com
  -- data anterior a ele e leitura errada ou papel trocado. Recusa a remessa
  -- inteira, como as faixas fora de ordem — porque o OCR troca digito calado.
  select min(case when d.papel =  'contrato' then d.data_documento end),
         min(case when d.papel <> 'contrato' then d.data_documento end)
    into d_contrato, d_outro
    from public.legal_documentos d
   where d.contrato_id = cad;

  if d_contrato is not null and d_outro is not null and d_outro < d_contrato then
    raise exception
      'documento de % e anterior ao contrato principal, de % — ou a data foi lida errada, ou o papel esta trocado',
      to_char(d_outro,'DD/MM/YYYY'), to_char(d_contrato,'DD/MM/YYYY');
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.legal_worker_texto_da_cadeia(_contrato_id uuid)
 RETURNS TABLE(documento_id uuid, papel text, ordem integer, nome_arquivo text, pagina integer, texto text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select d.id, d.papel, d.ordem, d.nome_arquivo, p.pagina, p.texto
    from public.legal_documentos d
    join public.legal_paginas p on p.documento_id = d.id
   where d.contrato_id = _contrato_id
   -- 31/08/2026 — a cadeia era entregue em ordem de CHEGADA (`d.ordem`, que e
   -- max(ordem)+1, puro carimbo de upload). Medido: na ACADEMIA o aditivo de
   -- maio/2025 estava em ordem 1 e o contrato de novembro/2024 em ordem 2 — o
   -- modelo lia a cadeia de tras para a frente.
   -- Agora: contrato principal SEMPRE primeiro; depois, entre aditivos e
   -- anexos, a data do proprio papel; `ordem` so como desempate.
   order by (d.papel <> 'contrato'), d.data_documento nulls last, d.ordem, p.pagina;
$function$
;

CREATE OR REPLACE FUNCTION public.legal_worker_uso(_contrato_id uuid, _etapa text, _uso jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- Medir NUNCA pode derrubar o que se mede: nada aqui levanta excecao por
  -- campo faltando. Uma chamada que falhou tem tokens nulos e `ok = false`, e
  -- isso e informacao — leitura que estourou o tempo tambem foi cobrada.
  insert into public.legal_ia_uso (
    contrato_id, etapa, modelo, ok, erro,
    tokens_entrada, tokens_cache_escrita, tokens_cache_leitura, tokens_saida,
    duracao_ms, documentos, paginas, caracteres)
  values (
    _contrato_id,
    coalesce(nullif(_etapa,''), 'extracao'),
    coalesce(nullif(_uso->>'modelo',''), '(desconhecido)'),
    coalesce((_uso->>'ok')::boolean, false),
    left(nullif(_uso->>'erro',''), 300),
    nullif(_uso->>'tokens_entrada','')::int,
    nullif(_uso->>'tokens_cache_escrita','')::int,
    nullif(_uso->>'tokens_cache_leitura','')::int,
    nullif(_uso->>'tokens_saida','')::int,
    nullif(_uso->>'duracao_ms','')::int,
    nullif(_uso->>'documentos','')::int,
    nullif(_uso->>'paginas','')::int,
    nullif(_uso->>'caracteres','')::int);
end $function$
;

-- ── permissoes ────────────────────────────────────────────────────────────
revoke all on function public.legal_worker_data_documento(uuid, date, integer, text, text) from public;
grant execute on function public.legal_worker_data_documento(uuid, date, integer, text, text) to service_role, worker_banco;

revoke all on function public.legal_worker_uso(uuid, text, jsonb) from public;
grant execute on function public.legal_worker_uso(uuid, text, jsonb) to service_role, worker_banco;

grant select on public.legal_ia_uso to service_role;
