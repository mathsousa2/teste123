-- 0248 — Unidade única, etapa 1 (planta da Fase 1, passo 3; decisões D-12, D-19).
--
-- Hoje cada academia existe em TRÊS cadastros: units (Contas/Acordo, código texto rdp/ari/tai), care_units (Zelo,
-- sigla RDP/ARI/TAI) e m4_unidades (painel novo). Criar uma unidade pela tela Contas › Unidades criava SÓ a ficha
-- do Contas; Zelo e painel ficavam sem ela (medido 12/12: nenhuma função ou tela cria m4_unidades nem care_units).
--
-- Esta etapa (aditiva, nada é apagado):
--   1. m4_unidades vira o cadastro OFICIAL: recebe sigla, cor e ordem (copiadas dos outros dois).
--   2. Nova função m4_criar_unidade: cria a unidade no oficial E as duas fichas antigas, já ligadas, de uma vez só.
--   3. Mudou o oficial (nome, sigla, cor, ordem) → as fichas antigas acompanham sozinhas (gatilho).
--   4. A sigla nunca muda depois de criada (vai impressa na etiqueta das máquinas).
--   5. A edição pela tela antiga (admin_update_unit) passa pelo oficial.
--   6. A ficha antiga do Contas (units) passa a respeitar o cliente, como as outras da 0247.
-- Etapa 2 (depois): cada tabela que aponta para units/care_units ganha a ligação nova (m4_unidades.id), as telas
-- passam a ler a nova, e só então units e care_units saem, com cópia de segurança.
--
-- ⚠️ Sigla: a etiqueta da máquina e o QR (/zelo/m/RDP-0001) não carregam o cliente, então por ora a sigla é ÚNICA
-- NO M4 INTEIRO (care_units.code continua único). Quando o QR carregar o cliente, vira «única no cliente» (D-12).
-- ⚠️ admin_delete_unit (apaga lançamentos) NÃO foi tocada: fica como está; apagar unidade vira «encerrar» depois.
--
-- Reverter: drop do gatilho e das funções novas; admin_update_unit volta ao texto antigo (no fim deste arquivo);
-- as colunas novas podem ficar (não atrapalham) ou sair; recriar care_units_name_key e a policy antiga de units.

-- 1) O oficial recebe sigla, cor e ordem --------------------------------------------------------------------------------
alter table public.m4_unidades
  add column if not exists sigla text,
  add column if not exists cor   text,
  add column if not exists ordem integer;

alter table public.m4_unidades
  add constraint m4_unidades_sigla_ck check (sigla is null or sigla ~ '^[A-Z]{3}$'),
  add constraint m4_unidades_cor_ck   check (cor is null or cor ~ '^#[0-9A-Fa-f]{6}$');

update public.m4_unidades u set sigla = c.code
  from public.care_units c where c.id = u.care_unit_id and u.sigla is null and c.code ~ '^[A-Z]{3}$';
update public.m4_unidades u set cor = x.color, ordem = x.sort_order
  from public.units x where x.id = u.legal_unit_id and u.cor is null;

create unique index if not exists m4_unidades_sigla_unica on public.m4_unidades (sigla) where sigla is not null;

comment on column public.m4_unidades.sigla is 'Sigla de 3 letras (RDP). Vai no código e na etiqueta das máquinas; nunca muda depois de criada. Única no M4 enquanto o QR não carregar o cliente. 0248.';
comment on column public.m4_unidades.cor   is 'Cor da unidade nos gráficos (#RRGGBB). Fonte oficial; units.color é espelho. 0248.';
comment on column public.m4_unidades.ordem is 'Ordem de exibição. Fonte oficial; units.sort_order é espelho. 0248.';

-- O nome da unidade se repete entre clientes (dois «Centro»); o Zelo exigia nome único no M4 inteiro.
alter table public.care_units drop constraint if exists care_units_name_key;

-- 2) Sigla não muda + espelho para as fichas antigas -----------------------------------------------------------------------
create or replace function public.m4_unidades_espelhar()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if tg_op = 'UPDATE' and old.sigla is not null and new.sigla is distinct from old.sigla then
    raise exception 'a sigla da unidade (%) não muda depois de criada — ela está impressa nas etiquetas', old.sigla;
  end if;
  if new.legal_unit_id is not null then
    update public.units
       set name = new.nome,
           color = coalesce(new.cor, color),
           sort_order = coalesce(new.ordem, sort_order)
     where id = new.legal_unit_id
       and (name, color, sort_order) is distinct from (new.nome, coalesce(new.cor, color), coalesce(new.ordem, sort_order));
  end if;
  if new.care_unit_id is not null then
    update public.care_units
       set name = new.nome,
           code = coalesce(new.sigla, code)
     where id = new.care_unit_id
       and (name, code) is distinct from (new.nome, coalesce(new.sigla, code));
  end if;
  return new;
end
$function$;
revoke execute on function public.m4_unidades_espelhar() from public, anon, authenticated;

drop trigger if exists m4_unidades_espelhar on public.m4_unidades;
create trigger m4_unidades_espelhar
  after insert or update of nome, sigla, cor, ordem, care_unit_id, legal_unit_id on public.m4_unidades
  for each row execute function public.m4_unidades_espelhar();

-- 3) Criar a unidade num lugar só ------------------------------------------------------------------------------------------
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
  if exists (select 1 from public.m4_unidades where sigla = _sig)
     or exists (select 1 from public.care_units where code = _sig) then
    raise exception 'a sigla % já está em uso', _sig;
  end if;

  -- código antigo do Contas/Acordo (texto): o mesmo de sempre, gerado do nome
  _base := nullif(public._slugify_unit(_nome_l), '');
  _base := coalesce(_base, 'unidade');
  _cand := _base;
  while exists (select 1 from public.units where id = _cand) loop
    _i := _i + 1; _cand := _base || '-' || _i;
  end loop;
  select coalesce(max(sort_order), 0) + 1 into _ordem from public.units;

  insert into public.units (id, name, color, sort_order) values (_cand, _nome_l, _cor, _ordem);
  insert into public.care_units (name, code) values (_nome_l, _sig) returning id into _care;

  -- endereço /marca/unidade: o nome da unidade, único dentro do cliente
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
comment on function public.m4_criar_unidade(text, text, text, text) is 'Cria a unidade no cadastro oficial (m4_unidades) e as fichas do Contas (units) e do Zelo (care_units), ligadas. 0248.';
revoke execute on function public.m4_criar_unidade(text, text, text, text) from public, anon;
grant  execute on function public.m4_criar_unidade(text, text, text, text) to authenticated, service_role;

-- 4) A edição pela tela antiga passa pelo oficial ---------------------------------------------------------------------------
-- Mesma assinatura e mesmo retorno: create or replace preserva a ACL.
create or replace function public.admin_update_unit(_id text, _name text, _color text)
returns units language plpgsql security definer set search_path to 'public' as $function$
declare result public.units;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'forbidden';
  end if;
  if _name is null or length(btrim(_name)) = 0 then
    raise exception 'nome é obrigatório';
  end if;
  if _color is null or _color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'cor inválida';
  end if;
  -- oficial primeiro; o gatilho espelha para units e care_units
  update public.m4_unidades set nome = btrim(_name), cor = _color, atualizado_em = now() where legal_unit_id = _id;
  update public.units set name = btrim(_name), color = _color where id = _id returning * into result;
  if not found then raise exception 'unidade não encontrada'; end if;
  return result;
end
$function$;

-- 5) A ficha antiga do Contas respeita o cliente (complemento da 0247) -----------------------------------------------------
-- antes: using (is_approved(auth.uid()) AND (has_role admin OR manager OR viewer OR socio_investidor))
alter policy approved_read on public.units
  using (public.is_approved(auth.uid())
         and (public.has_role(auth.uid(), 'admin'::public.app_role)
              or ((public.has_role(auth.uid(), 'manager'::public.app_role)
                   or public.has_role(auth.uid(), 'viewer'::public.app_role)
                   or public.has_role(auth.uid(), 'socio_investidor'::public.app_role))
                  and public.m4_mesmo_cliente_legal(auth.uid(), id))));

-- Texto antigo de admin_update_unit (para reverter): sem o «update public.m4_unidades …»; o resto igual.
