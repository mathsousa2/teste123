create or replace function public.legal_correcoes_sem_devolucao_aberta()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (
    select 1
      from public.legal_devolucoes v
      join public.legal_documentos d on d.id = v.documento_id
     where d.contrato_id = new.contrato_id
       and v.resolvido_em is null
  ) then
    raise exception 'ha documento devolvido nesta cadeia — resolva a devolucao antes de lancar';
  end if;
  return new;
end $$;

create trigger legal_correcoes_trava_devolucao
  before insert on public.legal_correcoes
  for each row execute function public.legal_correcoes_sem_devolucao_aberta();