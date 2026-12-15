-- 0252 · Histórico do contrato de agregador por unidade (varredura 12/12/2026, correção pequena da Fase 0).
-- Antes: renovar o contrato (salvarAgregador → upsert) APAGAVA o valor antigo do check-in, o plano e o teto.
-- Agora: toda alteração ou remoção guarda a versão anterior, com até quando ela valeu e quem trocou.
-- Só acrescenta (tabela nova + gatilho); nada é apagado. Reversível: drop trigger/função/tabela.

create table if not exists public.m4_unidade_agregadores_historico (
  id bigint generated always as identity primary key,
  unidade_id uuid not null references public.m4_unidades(id),
  agregador text not null references public.m4_agregadores(key),
  ativo boolean,
  plano text,
  codigo text,
  valor_checkin numeric,
  teto_checkins integer,
  primeira_visita_gratis boolean,
  valia_desde timestamptz,          -- o atualizado_em da versão antiga (quando ela começou a valer, se gravado)
  valia_ate timestamptz not null default now(),
  trocado_por uuid default auth.uid(),
  motivo text not null check (motivo in ('alterado', 'removido'))
);
create index if not exists m4_unidade_agregadores_historico_ua on public.m4_unidade_agregadores_historico (unidade_id, agregador, valia_ate desc);

alter table public.m4_unidade_agregadores_historico enable row level security;
revoke all on public.m4_unidade_agregadores_historico from public, anon, authenticated;
grant select on public.m4_unidade_agregadores_historico to authenticated;
grant all on public.m4_unidade_agregadores_historico to service_role;
create policy m4_unidade_agregadores_historico_ler on public.m4_unidade_agregadores_historico
  for select to authenticated using (has_role(auth.uid(), 'admin'::app_role));
-- Sem policy de escrita: só o gatilho grava (security definer).

create or replace function public.m4_unidade_agregadores_guardar_versao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (old.ativo, old.plano, old.codigo, old.valor_checkin, old.teto_checkins, old.primeira_visita_gratis)
       is not distinct from (new.ativo, new.plano, new.codigo, new.valor_checkin, new.teto_checkins, new.primeira_visita_gratis) then
    return new; -- nada que importe mudou
  end if;
  insert into public.m4_unidade_agregadores_historico
    (unidade_id, agregador, ativo, plano, codigo, valor_checkin, teto_checkins, primeira_visita_gratis, valia_desde, motivo)
  values
    (old.unidade_id, old.agregador, old.ativo, old.plano, old.codigo, old.valor_checkin, old.teto_checkins, old.primeira_visita_gratis,
     old.atualizado_em, case when tg_op = 'DELETE' then 'removido' else 'alterado' end);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke execute on function public.m4_unidade_agregadores_guardar_versao() from public, anon, authenticated;
grant execute on function public.m4_unidade_agregadores_guardar_versao() to service_role;

drop trigger if exists m4_unidade_agregadores_versao on public.m4_unidade_agregadores;
create trigger m4_unidade_agregadores_versao
  before update or delete on public.m4_unidade_agregadores
  for each row execute function public.m4_unidade_agregadores_guardar_versao();
