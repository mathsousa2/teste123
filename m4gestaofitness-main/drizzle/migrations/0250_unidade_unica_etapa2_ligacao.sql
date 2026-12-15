-- 0250 — Unidade única, etapa 2, passo A: cada tabela que aponta para a unidade ganha a ligação OFICIAL
-- (m4_unidade_id → m4_unidades), AO LADO da antiga (unit_id). Nada é tirado nem apagado (pasta «M4 · Estrutura
-- da plataforma», planta da Fase 1, passo 3; decisão D-19).
--
-- Passos seguintes (outras migrações): B) as telas passam a ler m4_unidade_id; C) unit_id e os cadastros antigos
-- (units, care_units) saem — só depois que o código no ar não os lê mais (banco.md §4.3).
--
-- O que tem aqui:
-- 1. Uma função de gatilho comum: lê unit_id da linha (texto «rdp» = Contas/Acordo; uuid = Zelo) e preenche
--    m4_unidade_id. Quem grava continua gravando só unit_id, como hoje.
-- 2. Para cada uma das 39 tabelas (care_machines já tem desde a 0248/0249): coluna, índice, gatilho e o
--    preenchimento do que já existe. O preenchimento roda com os gatilhos da própria tabela desligados, para não
--    mexer em updated_at nem disparar efeito colateral: só a coluna nova muda.
-- Fora, de propósito: regiao_* (a «unidade» lá é de concorrente, não nossa) e finance_ia_perguntas.unit_id
-- (uuid sempre vazio — 42 linhas, medido em 13/12).
--
-- Reverter: para cada tabela, drop trigger <t>_unidade_oficial e drop column m4_unidade_id; drop das 2 funções.

create or replace function public.m4_unidade_do_unit(_v text)
returns uuid language sql stable security definer set search_path to 'public' as $$
  select case
    when _v is null then null
    when _v ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (select id from public.m4_unidades where care_unit_id = _v::uuid)
    else (select id from public.m4_unidades where legal_unit_id = _v)
  end
$$;
revoke execute on function public.m4_unidade_do_unit(text) from public, anon, authenticated;
grant execute on function public.m4_unidade_do_unit(text) to service_role;

create or replace function public.m4_preencher_unidade_oficial()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare _v text := to_jsonb(new)->>'unit_id';
begin
  if new.m4_unidade_id is null
     or (tg_op = 'UPDATE' and _v is distinct from (to_jsonb(old)->>'unit_id')) then
    new.m4_unidade_id := public.m4_unidade_do_unit(_v);
  end if;
  return new;
end
$function$;
revoke execute on function public.m4_preencher_unidade_oficial() from public, anon, authenticated;

do $$
declare
  _t text;
  _tabelas text[] := array[
    -- Contas / Acordo / EVO (unit_id em texto: rdp, ari, tai)
    'amortizacao_metas','banco_conciliacoes','banco_contas','custom_rows','evo_credentials','extras','finance_emails',
    'financiamento_planos','financiamentos','legal_contratos','legal_correcoes','legal_invites','legal_user_roles',
    'monthly_entries','resultado_congelado','user_units','congelamento_contratos','divida_congelada',
    'evo_checkin_dump','evo_deposit_dump','evo_dump_runs','evo_plano_dump','evo_sales_dump','evo_venda_dump',
    'evo_venda_item_dump','finance_notifications','legal_correcoes_pedidas','legal_notificacoes','rescisao_itens',
    -- Zelo (unit_id uuid de care_units)
    'care_access_requests','care_device_sync','care_floorplans','care_supply_requests','care_tecnico_agenda',
    'care_unit_seq','care_user_roles','care_notifications','care_occurrence_audit','care_tecnico_agenda_dia'];
begin
  foreach _t in array _tabelas loop
    execute format('alter table public.%I add column if not exists m4_unidade_id uuid references public.m4_unidades(id)', _t);
    execute format('create index if not exists %I on public.%I (m4_unidade_id)', _t || '_m4_unidade_id_idx', _t);
    execute format('drop trigger if exists %I on public.%I', _t || '_unidade_oficial', _t);
    execute format('create trigger %I before insert or update of unit_id, m4_unidade_id on public.%I
                    for each row execute function public.m4_preencher_unidade_oficial()', _t || '_unidade_oficial', _t);
    -- o que já existe: só a coluna nova muda
    execute format('alter table public.%I disable trigger user', _t);
    execute format('update public.%I set m4_unidade_id = public.m4_unidade_do_unit(unit_id::text)
                    where m4_unidade_id is null and unit_id is not null', _t);
    execute format('alter table public.%I enable trigger user', _t);
  end loop;
end $$;
