-- 0302 · O contador no M4 e o status do eSocial de cada vínculo (D-93).
-- (1) Status do eSocial no vínculo: pendente → enviado (recibo, data, quem). Quem entra como «já trabalha»
--     (origem cadastro_existente) nasce «já registrado». (2) m4_contador_do_cliente: login aprovado com o cargo
--     «contador» no cliente. (3) O contador VÊ os vínculos do cliente e a raça/cor (o eSocial pede); não edita.
-- (4) m4_registrar_esocial: o contador (ou o Diretor) marca o envio. Aditiva; funções com a mesma assinatura.

alter table public.m4_vinculos
  add column if not exists esocial_status text not null default 'pendente',
  add column if not exists esocial_recibo text,
  add column if not exists esocial_enviado_em date,
  add column if not exists esocial_registrado_por uuid references public.profiles(id),
  add column if not exists esocial_registrado_em timestamptz;
alter table public.m4_vinculos drop constraint if exists m4_vinculos_esocial_status_check;
alter table public.m4_vinculos add constraint m4_vinculos_esocial_status_check
  check (esocial_status in ('pendente', 'enviado', 'ja_registrado'));
update public.m4_vinculos set esocial_status = 'ja_registrado' where origem = 'cadastro_existente' and esocial_status = 'pendente';

create or replace function public.m4_vinculos_esocial_inicial() returns trigger language plpgsql
set search_path to 'public' as $$
begin
  if new.origem = 'cadastro_existente' and new.esocial_status = 'pendente' then new.esocial_status := 'ja_registrado'; end if;
  return new;
end $$;
revoke execute on function public.m4_vinculos_esocial_inicial() from public, anon, authenticated;
drop trigger if exists m4_vinculos_esocial_inicial on public.m4_vinculos;
create trigger m4_vinculos_esocial_inicial before insert on public.m4_vinculos
  for each row execute function public.m4_vinculos_esocial_inicial();

create or replace function public.m4_contador_do_cliente(_uid uuid, _empresa text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select _uid is not null and _empresa is not null and exists (
    select 1 from m4_atuacoes a join profiles p on p.id = a.user_id and p.status = 'approved' and p.archived_at is null
     where a.user_id = _uid and a.empresa_id = _empresa and a.cargo = 'contador')
$$;
revoke execute on function public.m4_contador_do_cliente(uuid, text) from public, anon, authenticated;
grant execute on function public.m4_contador_do_cliente(uuid, text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.m4_pode_ver_vinculo(_uid uuid, _vinculo uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from m4_vinculos v
     where v.id = _vinculo and (
       m4_admin_cliente(_uid, v.empresa_id)
       or m4_contador_do_cliente(_uid, v.empresa_id)
       or v.user_id = _uid
       or exists (select 1 from profiles p where p.id = _uid and p.parte_id is not null and p.parte_id = v.parte_id)
       or exists (select 1 from m4_atuacoes a
                   where a.user_id = _uid and a.empresa_id = v.empresa_id and a.cargo = 'gerente_unidade'
                     and (a.todas_unidades or exists (select 1 from m4_atuacao_unidades au
                                                       where au.atuacao_id = a.id and au.unidade_id = v.contratante_unidade_id)))))
$function$;

drop policy if exists m4_pessoa_sensiveis_ler on public.m4_pessoa_sensiveis;
create policy m4_pessoa_sensiveis_ler on public.m4_pessoa_sensiveis for select to authenticated using (
  m4_admin_cliente(auth.uid(), empresa_id)
  or m4_contador_do_cliente(auth.uid(), empresa_id)
  or parte_id = (select p.parte_id from profiles p where p.id = auth.uid()));

create or replace function public.m4_registrar_esocial(_vinculo uuid, _recibo text, _enviado_em date)
returns void language plpgsql security definer set search_path to 'public' as $$
declare _uid uuid := auth.uid(); _emp text;
begin
  select empresa_id into _emp from m4_vinculos where id = _vinculo;
  if _emp is null then raise exception 'Vínculo não encontrado.'; end if;
  if not (m4_contador_do_cliente(_uid, _emp) or m4_admin_cliente(_uid, _emp)) then
    raise exception 'Registrar o envio ao eSocial é do contador ou do Diretor do cliente.';
  end if;
  if length(trim(coalesce(_recibo, ''))) < 5 then raise exception 'Informe o número do recibo do eSocial.'; end if;
  if _enviado_em is null or _enviado_em > current_date then raise exception 'Informe a data do envio (hoje ou antes).'; end if;
  update m4_vinculos set esocial_status = 'enviado', esocial_recibo = trim(_recibo), esocial_enviado_em = _enviado_em,
         esocial_registrado_por = _uid, esocial_registrado_em = now()
   where id = _vinculo;
end $$;
revoke execute on function public.m4_registrar_esocial(uuid, text, date) from public, anon;
grant execute on function public.m4_registrar_esocial(uuid, text, date) to authenticated, service_role;

-- (5) O contador passa a ver o módulo Equipe no hub (além do Contas), para chegar aos «Envios ao eSocial».
update public.m4_cargos set modulos = array_append(modulos, 'human')
 where key = 'contador' and not ('human' = any(modulos));
