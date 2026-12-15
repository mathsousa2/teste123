drop function if exists public.legal_worker_extrair_pegar();

create function public.legal_worker_extrair_pegar()
returns table(contrato_id uuid, identificador text, documentos integer, paginas integer,
              perfil text, tipo text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare c record;
begin
  -- resgate: cadeia que ficou 20 min em 'rodando' volta para a fila
  update public.legal_contratos
     set extracao_status = 'pendente',
         extracao_erro   = 'retomado apos parada do worker'
   where extracao_status = 'rodando'
     and coalesce(extracao_inicio, created_at) < now() - interval '20 minutes';

  select l.id, l.identificador, l.titulo, l.perfil, l.tipo
    into c
    from public.legal_contratos l
   where l.extracao_status = 'pendente'
     and l.status <> 'arquivado'
     and exists (select 1 from public.legal_documentos d where d.contrato_id = l.id)
     and not exists (select 1 from public.legal_documentos d
                      where d.contrato_id = l.id and d.ocr_status <> 'ok')
   order by l.created_at
   for update skip locked
   limit 1;

  if not found then return; end if;

  update public.legal_contratos
     set extracao_status = 'rodando',
         extracao_inicio = now(),
         extracao_erro   = null
   where id = c.id;

  contrato_id   := c.id;
  identificador := coalesce(c.identificador, c.titulo, left(c.id::text, 8));
  perfil        := c.perfil;
  tipo          := c.tipo;
  select count(*)::int into documentos from public.legal_documentos d where d.contrato_id = c.id;
  select count(*)::int into paginas
    from public.legal_paginas p
    join public.legal_documentos d on d.id = p.documento_id
   where d.contrato_id = c.id;
  return next;
end $function$;

revoke all on function public.legal_worker_extrair_pegar() from public;
grant execute on function public.legal_worker_extrair_pegar() to service_role, worker_banco;
