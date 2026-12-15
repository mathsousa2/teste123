-- 0289 — Acordo: fila de extração própria do leitor v2 (APLICADA 14/12/2026 pelo MCP, nome leitor_v2_c_extracao_v2).
-- ════════════════════════════════════════════════════════════════════════════
-- PROPOSTA C — fila de EXTRAÇÃO do v2 (14/12/2026). Gustavo: «pode seguir».
-- Regra: uma cadeia é do v2 quando TODOS os documentos são leitor='v2'. O v1 deixa
-- de pegar cadeia que tenha QUALQUER documento v2 (nunca disputam a mesma cadeia).
-- Reversível: recriar legal_worker_extrair_pegar sem o "and not exists (… leitor='v2')";
-- drop de legal_worker_v2_extrair_pegar e legal_worker_v2_suspeitas.
-- ════════════════════════════════════════════════════════════════════════════
create or replace function public.legal_worker_extrair_pegar()
 returns table(contrato_id uuid, identificador text, documentos integer, paginas integer, perfil text, tipo text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare c record;
begin
  update public.legal_contratos
     set extracao_status = 'pendente',
         extracao_erro   = 'retomado apos parada do worker'
   where extracao_status = 'rodando'
     and coalesce(extracao_inicio, created_at) < now() - interval '20 minutes'
     and not exists (select 1 from public.legal_documentos d where d.contrato_id = legal_contratos.id and d.leitor = 'v2');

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
     and not exists (select 1 from public.legal_documentos d where d.contrato_id = l.id and d.leitor = 'v2')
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

-- Cópia da do v1 com a regra invertida: só cadeia com TODOS os documentos v2.
create or replace function public.legal_worker_v2_extrair_pegar()
 returns table(contrato_id uuid, identificador text, documentos integer, paginas integer, perfil text, tipo text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare c record;
begin
  update public.legal_contratos
     set extracao_status = 'pendente',
         extracao_erro   = 'retomado apos parada do worker'
   where extracao_status = 'rodando'
     and coalesce(extracao_inicio, created_at) < now() - interval '20 minutes'
     and exists (select 1 from public.legal_documentos d where d.contrato_id = legal_contratos.id)
     and not exists (select 1 from public.legal_documentos d where d.contrato_id = legal_contratos.id and d.leitor <> 'v2');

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
     and not exists (select 1 from public.legal_documentos d where d.contrato_id = l.id and d.leitor <> 'v2')
   order by l.created_at
   for update skip locked
   limit 1;

  if not found then return; end if;

  update public.legal_contratos
     set extracao_status = 'rodando', extracao_inicio = now(), extracao_erro = null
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

-- Suspeitas e 2ª leitura das páginas da cadeia, para a extração marcar o campo cujo
-- trecho tem dígito duvidoso (confiança «baixa» + observação). Só cadeia do v2.
create or replace function public.legal_worker_v2_suspeitas(_contrato_id uuid)
 returns table(documento_id uuid, pagina integer, suspeitas jsonb, segunda_leitura jsonb)
 language sql stable security definer set search_path to 'public'
as $function$
  select p.documento_id, p.pagina, p.suspeitas, p.segunda_leitura
    from public.legal_paginas p
    join public.legal_documentos d on d.id = p.documento_id
   where d.contrato_id = _contrato_id and d.leitor = 'v2';
$function$;

revoke all on function public.legal_worker_v2_extrair_pegar() from public;
revoke all on function public.legal_worker_v2_suspeitas(uuid) from public;
revoke execute on function public.legal_worker_v2_extrair_pegar() from anon, authenticated;
revoke execute on function public.legal_worker_v2_suspeitas(uuid) from anon, authenticated;
grant execute on function public.legal_worker_v2_extrair_pegar() to service_role, worker_banco;
grant execute on function public.legal_worker_v2_suspeitas(uuid) to service_role, worker_banco;
