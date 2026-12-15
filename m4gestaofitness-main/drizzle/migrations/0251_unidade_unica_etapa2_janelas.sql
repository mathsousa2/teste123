-- 0251 — Unidade única, etapa 2, passo B: os cadastros antigos viram JANELAS do cadastro oficial.
--
-- Por quê (medido em 13/12): o código lê `units`/`care_units` e `unit_id` em ~650 pontos de 26 arquivos.
-- Reescrever tudo seria longo e arriscado. Em vez disso, o DADO passa a morar só em m4_unidades, e `units` e
-- `care_units` deixam de ser tabelas e viram VIEWS (janelas) sobre ele, com as MESMAS colunas e as MESMAS regras
-- de quem vê. O código continua igual e passa a ler o cadastro único sem saber. Resultado: unidade existe uma vez
-- só; criar unidade = uma linha em m4_unidades.
--
-- 1. m4_unidades recebe o estado do Zelo que só morava em care_units (início, ordem dos andares, treino).
-- 2. As tabelas antigas NÃO são apagadas: são renomeadas para _aposentada_*_20261213 (servem de cópia de
--    segurança) e fechadas para o navegador.
-- 3. As 26 ligações formais (FK) que apontavam para elas saem; a ligação oficial m4_unidade_id (0250) fica.
-- 4. As views reproduzem as regras antigas (policies de units/care_units). Para quem não é usuário do navegador
--    (servidor, robôs, funções internas) mostram tudo, como antes (RLS não valia para eles).
-- 5. Escrita pela janela do Zelo (início/treino/andares) é redirecionada ao cadastro oficial, com a mesma regra.
-- 6. Funções que gravavam nas tabelas antigas passam a gravar só no oficial; «Excluir unidade» fica desligado
--    (já falhava desde a 0248 por causa da ligação; vira «Encerrar» numa próxima obra).
--
-- Reverter: drop das views; renomear _aposentada_* de volta; recriar as FKs (lista no cabeçalho da 0250/obra);
-- restaurar as funções da 0248/0249. Os dados das tabelas antigas estão intactos nas _aposentada_*.

-- 1) Estado do Zelo no cadastro oficial --------------------------------------------------------------------------------
alter table public.m4_unidades add column if not exists zelo_iniciada_em timestamptz;
alter table public.m4_unidades add column if not exists zelo_ordem_andares text[];
alter table public.m4_unidades add column if not exists zelo_treino_ate timestamptz;
update public.m4_unidades u
   set zelo_iniciada_em = c.initialized_at, zelo_ordem_andares = c.floor_order, zelo_treino_ate = c.training_until
  from public.care_units c where c.id = u.care_unit_id;

-- a sigla não muda depois de criada (a regra morava no gatilho de espelho, que sai)
create or replace function public.m4_unidades_sigla_fixa()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if old.sigla is not null and new.sigla is distinct from old.sigla then
    raise exception 'a sigla da unidade (%) não muda depois de criada — ela está impressa nas etiquetas', old.sigla;
  end if;
  return new;
end
$function$;
revoke execute on function public.m4_unidades_sigla_fixa() from public, anon, authenticated;
drop trigger if exists m4_unidades_espelhar on public.m4_unidades;
drop function if exists public.m4_unidades_espelhar();
create trigger m4_unidades_sigla_fixa before update of sigla on public.m4_unidades
  for each row execute function public.m4_unidades_sigla_fixa();

-- 3) As ligações formais para as tabelas antigas saem ------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select conrelid::regclass as tabela, conname from pg_constraint
            where contype = 'f' and confrelid in ('public.units'::regclass, 'public.care_units'::regclass) loop
    execute format('alter table %s drop constraint %I', r.tabela, r.conname);
  end loop;
end $$;
create unique index if not exists m4_unidades_legal_unit_id on public.m4_unidades (legal_unit_id) where legal_unit_id is not null;
create unique index if not exists m4_unidades_care_unit_id on public.m4_unidades (care_unit_id) where care_unit_id is not null;

-- 2) As tabelas antigas viram cópia de segurança, fechadas ao navegador --------------------------------------------------
alter table public.units rename to _aposentada_units_20261213;
alter table public.care_units rename to _aposentada_care_units_20261213;
revoke all on public._aposentada_units_20261213 from anon, authenticated, sandbox_exec;
revoke all on public._aposentada_care_units_20261213 from anon, authenticated, sandbox_exec;
comment on table public._aposentada_units_20261213 is 'Cadastro antigo de unidades do Contas/Acordo, aposentado na 0251 (13/12/2026). Cópia de segurança; o dado mora em m4_unidades e «units» é uma view.';
comment on table public._aposentada_care_units_20261213 is 'Cadastro antigo de unidades do Zelo, aposentado na 0251 (13/12/2026). Cópia de segurança; o dado mora em m4_unidades e «care_units» é uma view.';

-- 4) As janelas --------------------------------------------------------------------------------------------------------
-- «quem é do navegador» = papéis anon/authenticated; servidor, robôs e funções internas veem tudo (como com RLS).
create view public.units with (security_barrier = true) as
  select u.legal_unit_id as id, u.nome as name, u.cor as color, u.ordem as sort_order, u.criado_em as created_at
    from public.m4_unidades u
   where u.legal_unit_id is not null
     and case when current_user in ('anon', 'authenticated') then
           public.is_approved(auth.uid()) and (
             public.has_role(auth.uid(), 'admin'::public.app_role)
             or ((public.has_role(auth.uid(), 'manager'::public.app_role)
                  or public.has_role(auth.uid(), 'viewer'::public.app_role)
                  or public.has_role(auth.uid(), 'socio_investidor'::public.app_role))
                 and public.m4_mesmo_cliente_legal(auth.uid(), u.legal_unit_id)))
         else true end;
comment on view public.units is 'Janela do cadastro oficial (m4_unidades) para o Contas/Acordo, com as regras antigas de quem vê. 0251.';

create view public.care_units with (security_barrier = true) as
  select u.care_unit_id as id, u.nome as name, u.sigla as code, u.criado_em as created_at,
         u.atualizado_em as updated_at, u.zelo_iniciada_em as initialized_at, u.zelo_ordem_andares as floor_order,
         u.zelo_treino_ate as training_until
    from public.m4_unidades u
   where u.care_unit_id is not null
     and case when current_user in ('anon', 'authenticated') then
           public.care_can_access_unit(auth.uid(), u.care_unit_id)
           or (public.is_approved(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), u.care_unit_id))
         else true end;
comment on view public.care_units is 'Janela do cadastro oficial (m4_unidades) para o Zelo, com as regras antigas de quem vê. 0251.';

revoke all on public.units, public.care_units from public, anon;
grant select on public.units, public.care_units to authenticated, service_role, sandbox_exec;
grant update on public.care_units to authenticated, service_role;

-- 5) Escrita pela janela do Zelo vai ao cadastro oficial (mesma regra da policy care_units_write) -----------------------
create or replace function public.care_units_gravar()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if tg_op <> 'UPDATE' then
    raise exception 'unidade nova é criada pelo cadastro oficial (Contas › Unidades); não se apaga unidade';
  end if;
  -- quem vem do navegador precisa da mesma permissão da policy antiga; servidor e robôs passam, como antes
  if coalesce(auth.role(), '') in ('anon', 'authenticated')
     and not (public.care_is_admin_or_gg(auth.uid()) and public.m4_mesmo_cliente_care(auth.uid(), old.id)) then
    raise exception 'sem permissão para alterar esta unidade';
  end if;
  update public.m4_unidades
     set nome = coalesce(nullif(btrim(new.name), ''), nome),
         zelo_iniciada_em = new.initialized_at,
         zelo_ordem_andares = new.floor_order,
         zelo_treino_ate = new.training_until,
         atualizado_em = now()
   where care_unit_id = old.id;
  return new;
end
$function$;
revoke execute on function public.care_units_gravar() from public, anon, authenticated;
create trigger care_units_gravar instead of insert or update or delete on public.care_units
  for each row execute function public.care_units_gravar();

create or replace function public.units_gravar()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  raise exception 'unidade é criada e alterada pelo cadastro oficial (Contas › Unidades)';
end
$function$;
revoke execute on function public.units_gravar() from public, anon, authenticated;
create trigger units_gravar instead of insert or update or delete on public.units
  for each row execute function public.units_gravar();

-- 6) Funções que gravavam nas tabelas antigas ---------------------------------------------------------------------------
drop function if exists public.admin_update_unit(text, text, text);
create function public.admin_update_unit(_id text, _name text, _color text)
returns public.units language plpgsql security definer set search_path to 'public' as $function$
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
  update public.m4_unidades set nome = btrim(_name), cor = _color, atualizado_em = now() where legal_unit_id = _id;
  if not found then raise exception 'unidade não encontrada'; end if;
  select * into result from public.units where id = _id;
  return result;
end
$function$;
revoke execute on function public.admin_update_unit(text, text, text) from public, anon;
grant execute on function public.admin_update_unit(text, text, text) to authenticated, service_role;

drop function if exists public.admin_create_unit(text, text);
create function public.admin_create_unit(_name text, _color text)
returns public.units language plpgsql security definer set search_path to 'public' as $function$
begin
  raise exception 'use «Nova unidade» com cliente e sigla (m4_criar_unidade)';
end
$function$;
revoke execute on function public.admin_create_unit(text, text) from public, anon;
grant execute on function public.admin_create_unit(text, text) to authenticated, service_role;

create or replace function public.admin_delete_unit(_id text)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  raise exception 'unidade não se apaga: os lançamentos dela iriam junto. Vai virar «Encerrar unidade».';
end
$function$;

create or replace function public.m4_criar_unidade(_empresa text, _nome text, _sigla text, _cor text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare
  _uid uuid := auth.uid();
  _nome_l text := btrim(coalesce(_nome, ''));
  _sig text := upper(btrim(coalesce(_sigla, '')));
  _base text; _cand text; _i int := 1; _ordem int;
  _id uuid; _slug text;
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

  -- chave do Contas/Acordo (texto) e do Zelo (uuid): continuam existindo, agora só como campos do cadastro único
  _base := coalesce(nullif(public._slugify_unit(_nome_l), ''), 'unidade');
  _cand := _base;
  while exists (select 1 from public.m4_unidades where legal_unit_id = _cand)
     or exists (select 1 from public._aposentada_units_20261213 where id = _cand) loop
    _i := _i + 1; _cand := _base || '-' || _i;
  end loop;
  select coalesce(max(ordem), 0) + 1 into _ordem from public.m4_unidades;

  _slug := _cand;
  if exists (select 1 from public.m4_unidades where empresa_id = _empresa and slug = _slug) then
    _slug := _slug || '-' || lower(_sig);
  end if;

  insert into public.m4_unidades (empresa_id, nome, slug, sigla, cor, ordem, care_unit_id, legal_unit_id, situacao)
  values (_empresa, _nome_l, _slug, _sig, _cor, _ordem, gen_random_uuid(), _cand, 'em_implantacao')
  returning id into _id;
  return _id;
end
$function$;

notify pgrst, 'reload schema';
