-- 0290 — Acordo: envios novos vão para o leitor v2 (APLICADA 14/12/2026 pelo MCP, nome leitor_v2_d_envios_novos_no_v2).
-- Gustavo: «ok pode tentar» (máquina atual da Fly, v1 ligado de reserva).
-- Contrato novo → v2. Documento novo em cadeia que já existe → o leitor da cadeia (nunca mistura v1 e v2,
-- senão nenhuma das duas filas de extração pega a cadeia). Simulado e desfeito em 14/12: aditivo em cadeia
-- antiga = v1; contrato novo = v2.
-- Reversível: alter column leitor set default 'v1'; drop trigger legal_documentos_leitor_da_cadeia; drop function.
alter table public.legal_documentos alter column leitor set default 'v2';

create or replace function public.legal_documentos_leitor_da_cadeia()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare l text;
begin
  select d.leitor into l from public.legal_documentos d
   where d.contrato_id = new.contrato_id
   order by d.created_at limit 1;
  if l is not null then new.leitor := l; end if;
  return new;
end $function$;

revoke all on function public.legal_documentos_leitor_da_cadeia() from public;
revoke execute on function public.legal_documentos_leitor_da_cadeia() from anon, authenticated;

drop trigger if exists legal_documentos_leitor_da_cadeia on public.legal_documentos;
create trigger legal_documentos_leitor_da_cadeia
  before insert on public.legal_documentos
  for each row execute function public.legal_documentos_leitor_da_cadeia();
