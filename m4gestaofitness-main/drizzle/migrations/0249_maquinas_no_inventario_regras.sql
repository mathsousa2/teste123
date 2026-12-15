-- 0249 — Máquinas no inventário, etapa 2: regras do banco (planta D-22 a D-26; pasta «M4 · Estrutura da plataforma»).
--
-- 1. O número da peça é único no DONO: na unidade oficial (m4_unidade_id) ou, para peça da empresa sem unidade
--    (inventário da própria M4), na empresa. Hoje a regra só valia pela ficha antiga do Zelo (unit_id).
-- 2. Peça criada pelo Zelo (que só conhece a ficha antiga, unit_id) ganha sozinha a unidade oficial e o cliente.
--    Medido em 12/12: as 180 peças de RDP já têm os dois; a regra é para as próximas.
-- 3. A sigla volta a ser única NO CLIENTE (D-12). Exceção: a sigla que já tem etiqueta antiga impressa
--    (/care/m/RDP030 não diz o cliente) fica reservada no M4 inteiro. Hoje: só RDP (as únicas máquinas no sistema).
--
-- 4. Código curto da unidade para o QR da etiqueta (decisão do Gustavo em 13/12: opção B). O QR leva
--    /i/<código>/<nº> (43 letras = os mesmos 33 módulos da etiqueta oficial); a página leva ao endereço da peça.
--    O código é único no M4 inteiro, nunca muda e não depende do nome nem do cliente.
--
-- Reverter: drop dos índices novos e do gatilho; recriar m4_unidades_sigla_unica (sigla) e care_units_code_key;
-- m4_criar_unidade volta ao texto da 0248.

-- 1) Número único no dono -------------------------------------------------------------------------------------------------
create unique index if not exists care_machines_numero_na_unidade
  on public.care_machines (m4_unidade_id, seq_number)
  where m4_unidade_id is not null and seq_number is not null;
create unique index if not exists care_machines_numero_na_empresa
  on public.care_machines (empresa_id, seq_number)
  where m4_unidade_id is null and empresa_id is not null and seq_number is not null;

-- 2) Peça do Zelo ganha a unidade oficial e o cliente ----------------------------------------------------------------------
create or replace function public.care_machines_dono_oficial()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare _u record;
begin
  if new.unit_id is not null
     and (new.m4_unidade_id is null or tg_op = 'UPDATE' and new.unit_id is distinct from old.unit_id) then
    select id, empresa_id into _u from public.m4_unidades where care_unit_id = new.unit_id;
    if found then
      new.m4_unidade_id := _u.id;
      new.empresa_id := coalesce(new.empresa_id, _u.empresa_id);
    end if;
  end if;
  return new;
end
$function$;
revoke execute on function public.care_machines_dono_oficial() from public, anon, authenticated;

drop trigger if exists care_machines_dono_oficial on public.care_machines;
create trigger care_machines_dono_oficial
  before insert or update of unit_id, m4_unidade_id on public.care_machines
  for each row execute function public.care_machines_dono_oficial();

-- 3) Sigla única no cliente, com a reserva das etiquetas antigas ------------------------------------------------------------
alter table public.m4_unidades add column if not exists etiqueta_antiga boolean not null default false;
comment on column public.m4_unidades.etiqueta_antiga is 'A unidade tem etiquetas antigas impressas (/care/m/<sigla><nº>), que não dizem o cliente: a sigla fica reservada no M4 inteiro. 0249.';

update public.m4_unidades u set etiqueta_antiga = true
 where exists (select 1 from public.care_machines m where m.unit_id = u.care_unit_id);

drop index if exists public.m4_unidades_sigla_unica;
create unique index if not exists m4_unidades_sigla_no_cliente on public.m4_unidades (empresa_id, sigla) where sigla is not null;
create unique index if not exists m4_unidades_sigla_reservada on public.m4_unidades (sigla) where sigla is not null and etiqueta_antiga;

-- a ficha do Zelo espelha a sigla; a unicidade passa a morar no cadastro oficial (acima)
alter table public.care_units drop constraint if exists care_units_code_key;
create index if not exists care_units_code on public.care_units (code);

-- 4) Código curto da unidade para o QR -------------------------------------------------------------------------------------
alter table public.m4_unidades add column if not exists codigo_qr text;
alter table public.m4_unidades add constraint m4_unidades_codigo_qr_ck check (codigo_qr is null or codigo_qr ~ '^[0-9A-Z]{6}$');
update public.m4_unidades set codigo_qr = upper(substr(replace(id::text, '-', ''), 1, 6)) where codigo_qr is null;
create unique index if not exists m4_unidades_codigo_qr on public.m4_unidades (codigo_qr) where codigo_qr is not null;
comment on column public.m4_unidades.codigo_qr is 'Código curto e fixo da unidade no QR da etiqueta (/i/<código>/<nº>). Único no M4; nunca muda. 0249.';

create or replace function public.m4_unidades_codigo_qr()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare _c text;
begin
  if new.codigo_qr is null then
    loop
      _c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      exit when not exists (select 1 from public.m4_unidades where codigo_qr = _c);
    end loop;
    new.codigo_qr := _c;
  elsif tg_op = 'UPDATE' and old.codigo_qr is not null and new.codigo_qr is distinct from old.codigo_qr then
    raise exception 'o código do QR da unidade (%) não muda: ele está impresso nas etiquetas', old.codigo_qr;
  end if;
  return new;
end
$function$;
revoke execute on function public.m4_unidades_codigo_qr() from public, anon, authenticated;
drop trigger if exists m4_unidades_codigo_qr on public.m4_unidades;
create trigger m4_unidades_codigo_qr before insert or update of codigo_qr on public.m4_unidades
  for each row execute function public.m4_unidades_codigo_qr();

-- m4_criar_unidade: a conferência da sigla passa a ser no cliente + reserva (resto igual à 0248)
create or replace function public.m4_criar_unidade(_empresa text, _nome text, _sigla text, _cor text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare
  _uid uuid := auth.uid();
  _nome_l text := btrim(coalesce(_nome, ''));
  _sig text := upper(btrim(coalesce(_sigla, '')));
  _base text; _cand text; _i int := 1; _ordem int;
  _care uuid; _id uuid; _slug text;
begin
  if not public.has_role(_uid, 'admin'::public.app_role) then
    raise exception 'só o administrador da M4 cria unidade por enquanto';
  end if;
  if not exists (select 1 from public.m4_empresas where id = _empresa) then
    raise exception 'cliente não encontrado';
  end if;
  if _nome_l = '' then raise exception 'nome é obrigatório'; end if;
  if _sig !~ '^[A-Z]{3}$' then raise exception 'a sigla tem 3 letras (ex.: RDP)'; end if;
  if _cor is null or _cor !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'cor inválida'; end if;
  if exists (select 1 from public.m4_unidades where empresa_id = _empresa and lower(nome) = lower(_nome_l)) then
    raise exception 'já existe a unidade «%» neste cliente', _nome_l;
  end if;
  if exists (select 1 from public.m4_unidades where empresa_id = _empresa and sigla = _sig) then
    raise exception 'a sigla % já está em uso neste cliente', _sig;
  end if;
  if exists (select 1 from public.m4_unidades where sigla = _sig and etiqueta_antiga) then
    raise exception 'a sigla % está reservada: já tem etiquetas antigas impressas', _sig;
  end if;

  _base := nullif(public._slugify_unit(_nome_l), '');
  _base := coalesce(_base, 'unidade');
  _cand := _base;
  while exists (select 1 from public.units where id = _cand) loop
    _i := _i + 1; _cand := _base || '-' || _i;
  end loop;
  select coalesce(max(sort_order), 0) + 1 into _ordem from public.units;

  insert into public.units (id, name, color, sort_order) values (_cand, _nome_l, _cor, _ordem);
  insert into public.care_units (name, code) values (_nome_l, _sig) returning id into _care;

  _slug := _cand;
  if exists (select 1 from public.m4_unidades where empresa_id = _empresa and slug = _slug) then
    _slug := _slug || '-' || lower(_sig);
  end if;

  insert into public.m4_unidades (empresa_id, nome, slug, sigla, cor, ordem, care_unit_id, legal_unit_id, situacao)
  values (_empresa, _nome_l, _slug, _sig, _cor, _ordem, _care, _cand, 'em_implantacao')
  returning id into _id;
  return _id;
end
$function$;
