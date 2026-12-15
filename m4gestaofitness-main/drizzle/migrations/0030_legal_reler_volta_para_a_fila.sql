CREATE OR REPLACE FUNCTION public.legal_worker_concluir(_documento_id uuid, _ok boolean, _erro text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _contrato uuid;
begin
  update public.legal_documentos
     set ocr_status = case when _ok then 'ok' else 'erro' end,
         ocr_erro   = case when _ok then null else left(regexp_replace(coalesce(_erro,''), '\s+', ' ', 'g'), 300) end,
         ocr_fim = now(), ocr_heartbeat = null
   where id = _documento_id
  returning contrato_id into _contrato;

  -- Sobra de leitura anterior. A leitura nova sobrescreve página por página
  -- (legal_worker_pagina faz upsert), então só ficam órfãs as páginas ALÉM da
  -- contagem nova. Duas travas de propósito:
  --   · só quando _ok — leitura que falhou não destrói o texto que existia;
  --   · se `paginas` for null, `pagina > null` é null e NADA é apagado.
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

  -- ⭐ 04/09/2026 — O TEXTO MUDOU, ENTÃO A FICHA DERIVADA DELE ESTÁ VELHA.
  --
  -- Até hoje, reler um documento refazia o OCR e NÃO refazia a extração:
  -- `extracao_status` ficava 'ok' da leitura anterior e a cadeia nunca mais
  -- voltava para a fila. Medido em 04/09 na cadeia do IPTU — OCR novo às
  -- 17:28:35, extração parada em 17:23:01, ficha na tela derivada de um texto
  -- que já não existia. Saiu de lá com um `update` à mão, o segundo do dia.
  --
  -- Mora AQUI, e não em quem chamou, porque aqui é onde o texto muda. Todo
  -- caminho que refaz o OCR passa por esta função.
  --
  -- TRÊS TRAVAS, e cada uma tem motivo:
  --   · só quando `_ok` — leitura que falhou não mexe na ficha que existe;
  --   · só quando NENHUM documento da cadeia está pendente ou rodando — numa
  --     cadeia de três, a fila só abre depois que o último terminar, senão a
  --     extração leria texto pela metade;
  --   · só quando NENHUM está em erro — aí o texto está incompleto e a ficha
  --     anterior continua sendo a válida.
  --
  -- As três cabem em `ocr_status <> 'ok'`, que é EXATAMENTE o predicado que
  -- `legal_worker_extrair_pegar` usa para escolher a cadeia. A simetria com
  -- quem consome a fila é o argumento: quem enfileira e quem desenfileira
  -- passam a concordar sobre o que é uma cadeia pronta.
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