-- 0263 · Fase 1b, A5 (banco). Três correções e o titular pessoa física. Nada é apagado.
-- 1) m4_criar_unidade: quem abre academia é quem ADMINISTRA O CLIENTE (m4_admin_cliente), não mais só o admin
--    global da M4 (que, pela D-34, nem enxerga outro cliente sem autorização).
-- 2) m4_unidades_marca: ligar a marca pela primeira vez (de vazio para uma marca) não é «troca de marca»; só a troca
--    de uma marca para outra vai para o histórico (antes gravava uma linha vazia).
-- 3) entidades_juridicas aceita PESSOA FÍSICA (CPF), para o titular do cliente ser PF ou PJ (D-38) e, na Parte B, para
--    a pessoa única (D-39). Passaporte/estrangeiro já existe como documento 'exterior' (D-40).
-- Corpos copiados do banco real (pg_get_functiondef, 14/12) com só a linha indicada trocada; assinatura igual.

CREATE OR REPLACE FUNCTION public.m4_criar_unidade(_empresa text, _nome text, _sigla text, _cor text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  _uid uuid := auth.uid();
  _nome_l text := btrim(coalesce(_nome, ''));
  _sig text := upper(btrim(coalesce(_sigla, '')));
  _base text; _cand text; _i int := 1; _ordem int;
  _id uuid; _slug text;
begin
  if not public.m4_admin_cliente(_uid, _empresa) then
    raise exception 'só quem administra este cliente abre academia nele';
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

CREATE OR REPLACE FUNCTION public.m4_unidades_marca()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    if new.marca_id is null and exists (select 1 from public.m4_marca_fichas where id = new.empresa_id) then
      new.marca_id := new.empresa_id;
    end if;
  elsif new.marca_id is distinct from old.marca_id and old.marca_id is not null then
    insert into public.m4_unidade_marcas_historico (unidade_id, marca_id) values (old.id, old.marca_id);
  end if;
  return new;
end $function$;

alter table public.entidades_juridicas add column if not exists cpf text;
alter table public.entidades_juridicas drop constraint if exists entidades_juridicas_cpf_11_digitos;
alter table public.entidades_juridicas add constraint entidades_juridicas_cpf_11_digitos check (cpf is null or cpf ~ '^[0-9]{11}$');
create unique index if not exists entidades_juridicas_cpf_uk on public.entidades_juridicas (cpf) where cpf is not null;
alter table public.entidades_juridicas drop constraint entidades_juridicas_documento_conhecido;
alter table public.entidades_juridicas add constraint entidades_juridicas_documento_conhecido
  check (documento = any (array['cnpj','cpf','exterior','a_cadastrar']));
alter table public.entidades_juridicas drop constraint if exists entidades_juridicas_cpf_se_documento;
alter table public.entidades_juridicas add constraint entidades_juridicas_cpf_se_documento
  check (documento <> 'cpf' or cpf is not null);
