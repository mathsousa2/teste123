-- 0282 · T3 e T4 (D-50) · SÓ A ESTRUTURA, sem nenhum número de cliente. Só cria; nada existente é alterado.
-- T3 · Regime tributário de cada CNPJ, com vigência: Simples (e o anexo), Presumido ou Real (+ RAT, FAP e terceiros,
--      que decidem os encargos do empregador fora do Simples). O campo antigo m4_unidades.regime_tributario (texto
--      sem data, vazio nas 4 fichas em 14/12) fica como está.
-- T4 · Convenção coletiva por sindicato, com vigência, as cláusulas (piso, reajuste, vale-refeição, adicionais) e a
--      que unidade se aplica, desde quando.
-- São tabelas de CLIENTE: cada linha diz de que cliente é (empresa_id). Lê quem é do mesmo cliente; registra e
-- corrige quem administra o cliente (m4_admin_cliente). Ninguém apaga: o que acabou ganha data de fim.
-- Os valores quem preenche é o Gustavo (com o contador), pela tela. Nada é preenchido aqui.

-- ─────────────────────────────── T3 · regime tributário ───────────────────────────────
create table if not exists public.m4_regimes_tributarios (
  id                    uuid        primary key default gen_random_uuid(),
  empresa_id            text        not null references public.m4_empresas (id),
  entidade_id           uuid        not null references public.entidades_juridicas (id),
  regime                text        not null check (regime in ('mei', 'simples', 'presumido', 'real')),
  simples_anexo         text        check (simples_anexo in ('I', 'II', 'III', 'IV', 'V')),
  rat_percentual        numeric(6, 4) check (rat_percentual is null or rat_percentual between 0 and 100),
  fap                   numeric(6, 4) check (fap is null or fap between 0 and 10),
  terceiros_percentual  numeric(6, 4) check (terceiros_percentual is null or terceiros_percentual between 0 and 100),
  vigente_desde         date        not null,
  vigente_ate           date,
  fonte                 text        not null check (length(btrim(fonte)) > 0),
  observacao            text,
  criado_por            uuid        references auth.users (id),
  criado_em             timestamptz not null default now(),
  check (vigente_ate is null or vigente_ate >= vigente_desde),
  check ((regime = 'simples') = (simples_anexo is not null))
);
comment on table public.m4_regimes_tributarios is 'T3: regime tributário de cada CNPJ do cliente, com vigência. Fonte = quem informou (ex.: o contador, em tal data). Tabela de cliente.';
create index if not exists m4_regimes_tributarios_entidade on public.m4_regimes_tributarios (entidade_id, vigente_desde);

-- ─────────────────────────────── T4 · convenção coletiva ───────────────────────────────
create table if not exists public.m4_convencoes (
  id                  uuid        primary key default gen_random_uuid(),
  empresa_id          text        not null references public.m4_empresas (id),
  nome                text        not null check (length(btrim(nome)) > 0),
  sindicato_laboral   text,
  sindicato_patronal  text,
  registro_mte        text,
  data_base_mes       smallint    check (data_base_mes between 1 and 12),
  vigente_desde       date        not null,
  vigente_ate         date,
  fonte_url           text        check (fonte_url is null or fonte_url ~ '^https://'),
  observacao          text,
  criado_por          uuid        references auth.users (id),
  criado_em           timestamptz not null default now(),
  check (vigente_ate is null or vigente_ate >= vigente_desde)
);
comment on table public.m4_convencoes is 'T4: convenção (ou acordo) coletiva que o cliente segue, com vigência e o registro no Mediador do MTE. Tabela de cliente.';

create table if not exists public.m4_convencao_clausulas (
  id            uuid        primary key default gen_random_uuid(),
  convencao_id  uuid        not null references public.m4_convencoes (id),
  empresa_id    text        not null references public.m4_empresas (id),
  tipo          text        not null check (tipo in ('piso', 'reajuste', 'vale_refeicao', 'adicional', 'outro')),
  descricao     text        not null check (length(btrim(descricao)) > 0),
  cargo         text,
  valor         numeric(14, 2),
  percentual    numeric(8, 4),
  unidade       text        check (unidade in ('R$/mês', 'R$/dia', 'R$/hora', '%')),
  clausula      text,
  vigente_desde date,
  criado_por    uuid        references auth.users (id),
  criado_em     timestamptz not null default now(),
  check (valor is null or percentual is null)
);
comment on table public.m4_convencao_clausulas is 'T4: cláusulas com número da convenção (piso por cargo, reajuste, vale-refeição, adicionais), cada uma com o nº da cláusula.';
create index if not exists m4_convencao_clausulas_conv on public.m4_convencao_clausulas (convencao_id);

create table if not exists public.m4_convencao_unidades (
  id            uuid        primary key default gen_random_uuid(),
  empresa_id    text        not null references public.m4_empresas (id),
  convencao_id  uuid        not null references public.m4_convencoes (id),
  unidade_id    uuid        not null references public.m4_unidades (id),
  vigente_desde date        not null,
  vigente_ate   date,
  criado_por    uuid        references auth.users (id),
  criado_em     timestamptz not null default now(),
  check (vigente_ate is null or vigente_ate >= vigente_desde)
);
comment on table public.m4_convencao_unidades is 'T4: qual convenção vale em cada academia, desde quando. Tabela de cliente.';

-- ─────────────────────────────── coerência (gatilhos) ───────────────────────────────
-- Cada linha só pode apontar para coisas do MESMO cliente; vigências do mesmo CNPJ / da mesma academia não se sobrepõem.
create or replace function public.m4_t3t4_coerencia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'm4_regimes_tributarios' then
    if not exists (select 1 from public.m4_unidades u where u.entidade_id = new.entidade_id and u.empresa_id = new.empresa_id)
       and not exists (select 1 from public.m4_empresas m where m.entidade_id = new.entidade_id and m.id = new.empresa_id) then
      raise exception 'este CNPJ não é de nenhuma academia nem o titular deste cliente';
    end if;
    if exists (select 1 from public.m4_regimes_tributarios r
                where r.entidade_id = new.entidade_id and r.id <> new.id
                  and daterange(r.vigente_desde, coalesce(r.vigente_ate, 'infinity'::date), '[]')
                   && daterange(new.vigente_desde, coalesce(new.vigente_ate, 'infinity'::date), '[]')) then
      raise exception 'este CNPJ já tem um regime nesse período: ponha data de fim no anterior primeiro';
    end if;
  elsif tg_table_name = 'm4_convencao_clausulas' then
    select c.empresa_id into new.empresa_id from public.m4_convencoes c where c.id = new.convencao_id;
  elsif tg_table_name = 'm4_convencao_unidades' then
    if not exists (select 1 from public.m4_convencoes c where c.id = new.convencao_id and c.empresa_id = new.empresa_id) then
      raise exception 'convenção de outro cliente';
    end if;
    if not exists (select 1 from public.m4_unidades u where u.id = new.unidade_id and u.empresa_id = new.empresa_id) then
      raise exception 'academia de outro cliente';
    end if;
    if exists (select 1 from public.m4_convencao_unidades x
                where x.unidade_id = new.unidade_id and x.id <> new.id
                  and daterange(x.vigente_desde, coalesce(x.vigente_ate, 'infinity'::date), '[]')
                   && daterange(new.vigente_desde, coalesce(new.vigente_ate, 'infinity'::date), '[]')) then
      raise exception 'esta academia já segue uma convenção nesse período: ponha data de fim na anterior primeiro';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.m4_t3t4_coerencia() from public, anon, authenticated;

drop trigger if exists m4_t3t4_coerencia on public.m4_regimes_tributarios;
create trigger m4_t3t4_coerencia before insert or update on public.m4_regimes_tributarios
  for each row execute function public.m4_t3t4_coerencia();
drop trigger if exists m4_t3t4_coerencia on public.m4_convencao_clausulas;
create trigger m4_t3t4_coerencia before insert or update on public.m4_convencao_clausulas
  for each row execute function public.m4_t3t4_coerencia();
drop trigger if exists m4_t3t4_coerencia on public.m4_convencao_unidades;
create trigger m4_t3t4_coerencia before insert or update on public.m4_convencao_unidades
  for each row execute function public.m4_t3t4_coerencia();

-- ─────────────────────────────── acesso ───────────────────────────────
alter table public.m4_regimes_tributarios enable row level security;
alter table public.m4_convencoes enable row level security;
alter table public.m4_convencao_clausulas enable row level security;
alter table public.m4_convencao_unidades enable row level security;

revoke all on public.m4_regimes_tributarios, public.m4_convencoes, public.m4_convencao_clausulas, public.m4_convencao_unidades
  from public, anon, authenticated;
grant select, insert, update on public.m4_regimes_tributarios, public.m4_convencoes, public.m4_convencao_clausulas, public.m4_convencao_unidades
  to authenticated;
grant all on public.m4_regimes_tributarios, public.m4_convencoes, public.m4_convencao_clausulas, public.m4_convencao_unidades
  to service_role;

do $$
declare t text;
begin
  foreach t in array array['m4_regimes_tributarios', 'm4_convencoes', 'm4_convencao_clausulas', 'm4_convencao_unidades'] loop
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.m4_mesmo_cliente(auth.uid(), empresa_id))', t || '_ler', t);
    execute format('drop policy if exists %I on public.%I', t || '_registrar', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.m4_admin_cliente(auth.uid(), empresa_id) and criado_por = auth.uid())', t || '_registrar', t);
    execute format('drop policy if exists %I on public.%I', t || '_corrigir', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.m4_admin_cliente(auth.uid(), empresa_id)) with check (public.m4_admin_cliente(auth.uid(), empresa_id))', t || '_corrigir', t);
  end loop;
end $$;
-- Sem policy de delete: ninguém apaga.
