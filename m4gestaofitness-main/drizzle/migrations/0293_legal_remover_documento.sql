-- 0293 — Acordo: remover documento numa transação só (14/12/2026).
-- Defeito (produção também): legal_campos.documento_id é ON DELETE SET NULL, mas legal_campos_citacao_ck
-- exige documento em todo campo citado → remover documento já extraído era sempre recusado. E o site
-- apagava os ARQUIVOS antes do registro: quando o banco recusava, o PDF sumia e o contrato ficava.
-- Agora: esta função apaga os campos citados daquele documento + o documento (páginas, faixas e
-- devoluções vão por cascata) e devolve a cadeia à fila de extração; o site só apaga os arquivos DEPOIS.
-- Recusa se algum campo daquele documento já foi CONFERIDO por pessoa (não se perde conferência calado).
-- Reversível: drop function; o site volta a apagar direto.
create or replace function public.legal_remover_documento(_documento_id uuid)
returns table (storage_path text, caminho_pesquisavel text, contrato_id uuid)
language plpgsql security definer set search_path = public as $$
declare d record; conferidos int;
begin
  select ld.id, ld.contrato_id, ld.storage_path, ld.caminho_pesquisavel, ld.ocr_status
    into d from legal_documentos ld where ld.id = _documento_id for update;
  if not found then raise exception 'Documento não encontrado.'; end if;
  if not (legal_direcao(auth.uid()) and m4_mesmo_cliente_legal(auth.uid(), legal_unidade_do_contrato(d.contrato_id))) then
    raise exception 'Sem permissão para remover documentos desta unidade.';
  end if;
  if d.ocr_status = 'rodando' then raise exception 'aguarde a leitura terminar'; end if;
  select count(*) into conferidos from legal_campos c where c.documento_id = d.id and c.conferido_em is not null;
  if conferidos > 0 then
    raise exception 'Este documento sustenta % campo(s) já conferido(s). Desfaça a conferência antes de remover — nada foi apagado.', conferidos;
  end if;
  delete from legal_campos c where c.documento_id = d.id;
  delete from legal_documentos ld where ld.id = d.id;
  update legal_contratos lc set extracao_status = 'pendente'
   where lc.id = d.contrato_id and exists (select 1 from legal_documentos x where x.contrato_id = d.contrato_id);
  return query select d.storage_path, d.caminho_pesquisavel, d.contrato_id;
end $$;
revoke all on function public.legal_remover_documento(uuid) from public, anon, authenticated;
grant execute on function public.legal_remover_documento(uuid) to authenticated, service_role;
