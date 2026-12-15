-- 0286 — Acordo: convivência leitor v1 × v2 (APLICADA 14/12/2026 pelo MCP, nome leitor_v2_b_convivencia_v1_v2).
-- Reversível: recriar legal_worker_pegar() sem o filtro leitor = 'v1' (texto anterior no 01_esquema_completo do backup).
-- ════════════════════════════════════════════════════════════════════════════
-- PROPOSTA B — Convivência v1 × v2 na mesma fila
-- M4 Acordo · 12/12/2026 · APLICADA 14/12/2026. Só depois da A, e só com «pode publicar».
--
-- O ÚNICO ponto em que o v2 toca no v1: a legal_worker_pegar() de produção passa
-- a ignorar documentos marcados leitor = 'v2'. Sem isto, os dois workers
-- disputariam o mesmo documento (o `for update skip locked` evita a leitura
-- dupla, mas não evita o v1 pegar um documento que era para o v2 comparar).
--
-- Enquanto nenhum documento tiver leitor = 'v2' (o padrão é 'v1'), esta mudança
-- não altera NADA no comportamento de produção — é a mesma consulta com um filtro
-- que todo documento existente satisfaz.
--
-- Troca definitiva (fim do projeto): o default de legal_documentos.leitor vira
-- 'v2', o m4-worker-leitor é desligado e o m4-worker-leitor-v2 assume.
-- Volta atrás: default de novo 'v1' e religar o v1.
-- ════════════════════════════════════════════════════════════════════════════
create or replace function public.legal_worker_pegar()
 returns table(documento_id uuid, contrato_id uuid, storage_path text, nome_arquivo text, bytes bigint, url_leitura text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare d record;
begin
  update public.legal_documentos
     set ocr_status='pendente', ocr_inicio=null, ocr_heartbeat=null,
         ocr_erro='retomado apos parada do worker'
   where ocr_status='rodando' and leitor = 'v1'
     and coalesce(ocr_heartbeat, ocr_inicio, created_at) < now() - interval '15 minutes';

  select l.id, l.contrato_id, l.storage_path, l.nome_arquivo, l.bytes, l.url_leitura
    into d
    from public.legal_documentos l
   where l.ocr_status='pendente' and l.leitor = 'v1'
   order by l.created_at
   for update skip locked
   limit 1;

  if not found then return; end if;

  update public.legal_documentos
     set ocr_status='rodando', ocr_inicio=now(), ocr_heartbeat=now(), ocr_erro=null
   where id = d.id;

  update public.legal_contratos
     set status='lendo', updated_at=now()
   where id = d.contrato_id and status in ('recebido','erro');

  documento_id := d.id; contrato_id := d.contrato_id;
  storage_path := d.storage_path; nome_arquivo := d.nome_arquivo; bytes := d.bytes;
  url_leitura := d.url_leitura;
  return next;
end $function$;
