-- 0200 — M4 Acordo (Gustavo 10/12, proposta B): a fila do leitor só pega contrato que TEM leitor.
-- Contrato guardado numa subcategoria sem gabarito (perfil null, ou perfil sem ficha/gabarito ativo — a franquia
-- hoje) fica 'pendente' e NÃO vai ao extrator, que pararia com «a categoria não tem ficha». Quando a subcategoria
-- ganhar ficha + gabarito, ele entra na fila sozinho. O OCR (páginas) roda igual: o texto já fica guardado.
-- CREATE OR REPLACE com o mesmo RETURNS TABLE: a ACL fica. Reversível: voltar ao corpo de antes (sem o filtro).
CREATE OR REPLACE FUNCTION public.legal_worker_extrair_pegar()
 RETURNS TABLE(contrato_id uuid, identificador text, documentos integer, paginas integer, perfil text, tipo text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
     and l.perfil is not null
     and exists (select 1 from public.legal_perfis p where p.perfil = l.perfil and p.ativo)
     and exists (select 1 from public.legal_gabaritos g where g.perfil = l.perfil and g.ativo)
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
