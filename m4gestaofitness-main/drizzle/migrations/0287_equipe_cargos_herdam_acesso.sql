-- 0287 · Cargos do Equipe HERDAM os perfis de acesso (D-68, aprovado 14/12 pelo PDF «Cargos do Equipe herdando os
-- perfis de acesso»). Uma lista só: cada perfil de m4_cargos vira, em cada cliente, uma «ficha de RH» em
-- m4_cargos_trabalho. Nome e acesso vêm do perfil (não se digitam); o cliente preenche CBO, salário de referência,
-- forma de pagar, exige CREF e «em uso». Só acrescenta: nada é apagado.
-- Numerada 0287 porque a outra sessão já usou até 0286 no ramo preview.

-- 1) Um cargo de trabalho por perfil e por cliente.
alter table public.m4_cargos_trabalho alter column acesso set not null;
create unique index if not exists m4_cargos_trabalho_empresa_acesso on public.m4_cargos_trabalho (empresa_id, acesso);

-- 2) O nome é sempre o do perfil.
create or replace function public.m4_cargo_trabalho_nome_do_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select c.nome into new.nome from public.m4_cargos c where c.key = new.acesso;
  return new;
end $$;
revoke execute on function public.m4_cargo_trabalho_nome_do_perfil() from public, anon, authenticated;
drop trigger if exists m4_cargos_trabalho_nome on public.m4_cargos_trabalho;
create trigger m4_cargos_trabalho_nome before insert or update of nome, acesso on public.m4_cargos_trabalho
  for each row execute function public.m4_cargo_trabalho_nome_do_perfil();

create or replace function public.m4_perfil_renomeado()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.m4_cargos_trabalho set nome = new.nome where acesso = new.key and nome is distinct from new.nome;
  return new;
end $$;
revoke execute on function public.m4_perfil_renomeado() from public, anon, authenticated;
drop trigger if exists m4_cargos_renomeia_trabalho on public.m4_cargos;
create trigger m4_cargos_renomeia_trabalho after update of nome on public.m4_cargos
  for each row execute function public.m4_perfil_renomeado();

-- 3) Semeadura: cria as fichas que faltam. Advogado, Contador, Desenvolvedor e Só leitura nascem desligados fora da
--    M4; professores e estagiário de musculação nascem com «exige CREF». CBO e salário ficam em branco.
create or replace function public.m4_semear_cargos_trabalho(_empresa text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.m4_cargos_trabalho (empresa_id, nome, acesso, forma_pagamento, exige_cref, ativo)
  select e.id, c.nome, c.key, 'mensal',
         c.key in ('professor_musculacao', 'professor_modalidade', 'estagiario_musculacao'),
         not (e.id <> 'm4' and c.key in ('advogado', 'contador', 'desenvolvedor', 'leitura'))
  from public.m4_empresas e cross join public.m4_cargos c
  where (_empresa is null or e.id = _empresa)
  on conflict (empresa_id, acesso) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.m4_semear_cargos_trabalho(text) from public, anon, authenticated;
grant execute on function public.m4_semear_cargos_trabalho(text) to service_role;

create or replace function public.m4_semear_cargos_cliente_novo()
returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.m4_semear_cargos_trabalho(new.id); return new; end $$;
revoke execute on function public.m4_semear_cargos_cliente_novo() from public, anon, authenticated;
drop trigger if exists m4_empresas_semeia_cargos on public.m4_empresas;
create trigger m4_empresas_semeia_cargos after insert on public.m4_empresas
  for each row execute function public.m4_semear_cargos_cliente_novo();

create or replace function public.m4_semear_cargos_perfil_novo()
returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.m4_semear_cargos_trabalho(null); return new; end $$;
revoke execute on function public.m4_semear_cargos_perfil_novo() from public, anon, authenticated;
drop trigger if exists m4_cargos_semeia_trabalho on public.m4_cargos;
create trigger m4_cargos_semeia_trabalho after insert on public.m4_cargos
  for each row execute function public.m4_semear_cargos_perfil_novo();

-- 4) Os clientes que já existem.
select public.m4_semear_cargos_trabalho(null);
