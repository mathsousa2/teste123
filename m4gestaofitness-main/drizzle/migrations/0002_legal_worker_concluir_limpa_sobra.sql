create or replace function public.legal_worker_concluir(_documento_id uuid, _ok boolean, _erro text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
end $function$;