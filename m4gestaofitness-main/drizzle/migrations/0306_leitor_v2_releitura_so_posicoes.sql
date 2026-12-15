-- 0306_leitor_v2_releitura_so_posicoes — Leitor v2: releitura «só posições» (proposta E de ~/Downloads/m4-leitor-v2, 14/12/2026).
-- Provada em Postgres local (banco/teste/testar-posicoes.sh): ficha, faixas, contratos e textos idênticos; espião 0.
-- 🔴 Aplicar só com autorização do Gustavo na conversa.
-- E — Releitura «só posições» pelo leitor v2 (proposta, 14/12/2026). NÃO APLICADA.
--
-- Objetivo: dar a posição das palavras (legal_paginas.palavras) aos documentos lidos
-- pelo v1 SEM refazer a ficha. Reler pelo caminho normal devolve a cadeia à extração
-- (legal_worker_concluir) e legal_worker_campo/legal_worker_faixas só mantêm a
-- conferência quando valor + documento + página + TRECHO voltam idênticos — com outro
-- modelo, quase nunca. Aqui o texto, a ficha, as faixas e as conferências não são tocados
-- POR CONSTRUÇÃO: nenhuma destas funções escreve em legal_campos, legal_faixas,
-- legal_paginas.texto ou legal_contratos.
--
-- Como: o documento ganha a marca releitura_modo = 'posicoes'. Com ela,
--   · legal_worker_paginas     recusa se a contagem nova ≠ a de páginas gravadas;
--   · legal_worker_v2_pagina   só atualiza palavras/nota/suspeitas/origem/tratamento/
--                              segunda_leitura e guarda o texto novo em texto_releitura
--                              (auditoria; o texto citado fica);
--   · legal_worker_concluir    volta o documento a 'ok' (também se a leitura FALHOU: o texto
--                              antigo segue válido), tira a marca e NÃO toca a cadeia.
-- O worker na Fly não muda (nenhum deploy). Sem a marca, as três funções fazem
-- exatamente o que fazem hoje (o corpo antigo segue abaixo do «if», byte a byte).
--
-- Quem marca: legal_marcar_releitura_posicoes, chamada pelo site (preview) com os links
-- já assinados; mesma permissão de legal_remover_documento (0293).
--
-- Reversível: drop function legal_marcar_releitura_posicoes; recriar as três funções sem
-- o bloco «posicoes» (definições de 14/12 em banco/teste/esquema_producao_legal.sql);
-- as colunas novas podem ficar (nulas) ou sair. Desfazer o DADO: update legal_paginas set
-- palavras = null, nota_media = null, suspeitas = '[]', origem = null, tratamento = null,
-- segunda_leitura = null, texto_releitura = null where documento_id in (...) — e
-- leitor = 'v1' nos documentos (é migration de dado).

alter table public.legal_documentos
  add column if not exists releitura_modo text
    constraint legal_documentos_releitura_modo_ck check (releitura_modo is null or releitura_modo = 'posicoes');
comment on column public.legal_documentos.releitura_modo is
  'Leitor v2 (14/12): ''posicoes'' = a próxima leitura grava só a posição das palavras; texto, ficha, faixas e conferências ficam. A marca sai quando a leitura termina.';

alter table public.legal_paginas add column if not exists texto_releitura text;
comment on column public.legal_paginas.texto_releitura is
  'Texto que o leitor v2 leu numa releitura «só posições». O texto citado (texto) não muda; este é só para medir se a leitura nova bate com a antiga.';

-- ── quem marca (site) ────────────────────────────────────────────────────────
create or replace function public.legal_marcar_releitura_posicoes(
  _documento_id uuid, _url_leitura text, _url_expira_em timestamptz,
  _url_envio_pesquisavel text, _caminho_pesquisavel text)
returns void language plpgsql security definer set search_path = public as $$
declare d record; n int;
begin
  select ld.id, ld.contrato_id, ld.ocr_status, ld.paginas, ld.releitura_modo
    into d from legal_documentos ld where ld.id = _documento_id for update;
  if not found then raise exception 'Documento não encontrado.'; end if;
  if not (legal_direcao(auth.uid()) and m4_mesmo_cliente_legal(auth.uid(), legal_unidade_do_contrato(d.contrato_id))) then
    raise exception 'Sem permissão para reler documentos desta unidade.';
  end if;
  if d.ocr_status <> 'ok' then
    raise exception 'Só um documento já lido (ok) pode ganhar posições; este está «%».', d.ocr_status;
  end if;
  select count(*) into n from legal_paginas p where p.documento_id = d.id;
  if d.paginas is null or d.paginas < 1 or n <> d.paginas then
    raise exception 'O documento tem % página(s) gravada(s) para % declarada(s); releia pelo caminho normal.', n, coalesce(d.paginas::text, 'nenhuma');
  end if;
  if coalesce(_url_leitura, '') = '' then raise exception 'sem link de leitura'; end if;
  update legal_documentos
     set leitor = 'v2', releitura_modo = 'posicoes', ocr_status = 'pendente',
         ocr_erro = null, ocr_inicio = null, ocr_fim = null, ocr_heartbeat = null,
         url_leitura = _url_leitura, url_expira_em = _url_expira_em,
         url_envio_pesquisavel = _url_envio_pesquisavel, caminho_pesquisavel = _caminho_pesquisavel
   where id = d.id;
end $$;
revoke all on function public.legal_marcar_releitura_posicoes(uuid, text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.legal_marcar_releitura_posicoes(uuid, text, timestamptz, text, text) to authenticated, service_role;

-- ── worker: contagem de páginas ──────────────────────────────────────────────
create or replace function public.legal_worker_paginas(_documento_id uuid, _paginas integer)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare modo text; gravadas int;
begin
  select releitura_modo into modo from public.legal_documentos where id = _documento_id;
  if modo = 'posicoes' then
    select count(*) into gravadas from public.legal_paginas where documento_id = _documento_id;
    if greatest(0, _paginas) <> gravadas then
      raise exception 'releitura só-posições: o documento tem % página(s) gravada(s) e a leitura nova contou % — nada foi trocado', gravadas, _paginas;
    end if;
    update public.legal_documentos set ocr_heartbeat = now()
     where id = _documento_id and ocr_status = 'rodando';
    return;
  end if;
  update public.legal_documentos
     set paginas = greatest(0, _paginas), ocr_heartbeat = now()
   where id = _documento_id and ocr_status = 'rodando';
end $function$;

-- ── worker v2: uma página ────────────────────────────────────────────────────
create or replace function public.legal_worker_v2_pagina(_documento_id uuid, _pagina integer, _texto text, _origem text, _palavras jsonb, _nota_media numeric, _suspeitas jsonb, _tratamento text, _segunda_leitura jsonb)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare modo text;
begin
  if not exists (select 1 from public.legal_documentos
                  where id = _documento_id and leitor = 'v2' and ocr_status = 'rodando') then
    raise exception 'documento % não está rodando no leitor v2', _documento_id;
  end if;
  select releitura_modo into modo from public.legal_documentos where id = _documento_id;
  if modo = 'posicoes' then
    update public.legal_paginas
       set origem = _origem, palavras = _palavras, nota_media = _nota_media,
           suspeitas = coalesce(_suspeitas, '[]'::jsonb), tratamento = left(_tratamento, 200),
           segunda_leitura = _segunda_leitura, texto_releitura = coalesce(_texto, '')
     where documento_id = _documento_id and pagina = _pagina;
    if not found then
      raise exception 'releitura só-posições: a página % do documento % não existia — nada foi criado', _pagina, _documento_id;
    end if;
    update public.legal_documentos set ocr_heartbeat = now() where id = _documento_id;
    return;
  end if;
  insert into public.legal_paginas (documento_id, pagina, texto, caracteres, origem, palavras,
                                    nota_media, suspeitas, tratamento, segunda_leitura)
  values (_documento_id, _pagina, coalesce(_texto, ''), length(coalesce(_texto, '')), _origem, _palavras,
          _nota_media, coalesce(_suspeitas, '[]'::jsonb), left(_tratamento, 200), _segunda_leitura)
  on conflict (documento_id, pagina) do update
     set texto = excluded.texto, caracteres = excluded.caracteres, origem = excluded.origem,
         palavras = excluded.palavras, nota_media = excluded.nota_media, suspeitas = excluded.suspeitas,
         tratamento = excluded.tratamento, segunda_leitura = excluded.segunda_leitura;
  update public.legal_documentos set ocr_heartbeat = now() where id = _documento_id;
end $function$;

-- ── worker (v1 e v2): concluir ───────────────────────────────────────────────
-- Só o bloco «posicoes» é novo; daí para baixo é a definição de produção de 14/12.
create or replace function public.legal_worker_concluir(_documento_id uuid, _ok boolean, _erro text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare _contrato uuid;
begin
  -- 14/12/2026 — releitura «só posições»: o documento volta a 'ok' MESMO SE FALHOU (o texto
  -- antigo nunca foi trocado e segue válido; a falha fica em ocr_erro para a medição), a
  -- marca sai, e NADA da cadeia muda: nem status do contrato (um «conferido» continuaria
  -- conferido), nem extracao_status (a ficha não volta para a extração), nem páginas apagadas.
  if exists (select 1 from public.legal_documentos where id = _documento_id and releitura_modo = 'posicoes') then
    update public.legal_documentos
       set ocr_status = 'ok',
           ocr_erro = case when _ok then null
                           else left('só posições falhou: ' || regexp_replace(coalesce(_erro,''), '\s+', ' ', 'g'), 300) end,
           ocr_fim = now(), ocr_heartbeat = null, releitura_modo = null
     where id = _documento_id;
    return;
  end if;

  update public.legal_documentos
     set ocr_status = case when _ok then 'ok' else 'erro' end,
         ocr_erro   = case when _ok then null else left(regexp_replace(coalesce(_erro,''), '\s+', ' ', 'g'), 300) end,
         ocr_fim = now(), ocr_heartbeat = null
   where id = _documento_id
  returning contrato_id into _contrato;

  if _ok then
    delete from public.legal_paginas p
     where p.documento_id = _documento_id
       and p.pagina > (select d.paginas
                         from public.legal_documentos d
                        where d.id = _documento_id);
  end if;

  if _contrato is null then return; end if;

  update public.legal_contratos c
     set status = case when exists (
           select 1 from public.legal_documentos d
            where d.contrato_id = c.id and d.ocr_status = 'erro') then 'erro' else 'lido' end,
         updated_at = now()
   where c.id = _contrato
     and not exists (select 1 from public.legal_documentos d
                      where d.contrato_id = c.id and d.ocr_status in ('pendente','rodando'));

  if _ok then
    update public.legal_contratos c
       set extracao_status = 'pendente',
           extracao_erro   = null,
           extracao_inicio = null,
           extracao_fim    = null
     where c.id = _contrato
       and not exists (select 1 from public.legal_documentos d
                        where d.contrato_id = c.id
                          and d.ocr_status <> 'ok');
  end if;
end $function$;
