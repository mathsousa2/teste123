-- 0264 · Fase 1b, Parte B (B1–B3): pessoa única (D-18, D-24, D-39, D-46, D-47, D-51).
-- A «parte» (entidades_juridicas) é a pessoa física (CPF) ou jurídica (CNPJ), uma vez só no M4.
-- B1: tipo PF/PJ + a ficha da pessoa física (m4_pessoas, campos da D-51).
-- B2: o login aponta para a pessoa (profiles.parte_id).
-- B3: o vínculo aponta para a pessoa (com ou sem login), com contratante, cargo, tipo «sócio» e dados bancários.
-- Só acrescenta. Nada é apagado. Leitura de PF só por quem tem razão de ver (LGPD).

-- B1 ─────────────────────────────────────────────────────────────────────────────
alter table public.entidades_juridicas add column if not exists tipo text;
update public.entidades_juridicas set tipo = case when documento = 'cpf' then 'pf' else 'pj' end where tipo is null;
alter table public.entidades_juridicas alter column tipo set default 'pj';
alter table public.entidades_juridicas alter column tipo set not null;
alter table public.entidades_juridicas add constraint entidades_juridicas_tipo_ck check (tipo in ('pf','pj'));
alter table public.entidades_juridicas add constraint entidades_juridicas_cpf_e_pf check (documento <> 'cpf' or tipo = 'pf');

create table public.m4_pessoas (
  parte_id uuid primary key references public.entidades_juridicas(id),
  nome_social text,
  nascimento date,
  passaporte text,
  pais text,
  rg_numero text,
  rg_orgao text,
  rg_uf text check (rg_uf is null or rg_uf ~ '^[A-Z]{2}$'),
  rg_emissao date,
  pis text check (pis is null or pis ~ '^[0-9]{11}$'),
  ctps_numero text,
  ctps_serie text,
  escolaridade text check (escolaridade is null or escolaridade in (
    'fundamental_incompleto','fundamental_completo','medio_incompleto','medio_completo',
    'tecnico','superior_incompleto','superior_completo','pos_graduacao','mestrado','doutorado')),
  celular text,
  email text,
  cep text check (cep is null or cep ~ '^[0-9]{8}$'),
  logradouro text, numero text, complemento text, bairro text, cidade text,
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  emergencia_nome text,
  emergencia_parentesco text,
  emergencia_telefone text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
comment on table public.m4_pessoas is 'Ficha da pessoa física (D-51): comum a todos os clientes; nome civil e CPF ficam em entidades_juridicas. Lê quem tem razão de ver (m4_pode_ver_parte).';

-- B2 ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles add column if not exists parte_id uuid references public.entidades_juridicas(id);
create unique index if not exists profiles_parte_id_uk on public.profiles(parte_id) where parte_id is not null;

-- B3 ─────────────────────────────────────────────────────────────────────────────
alter table public.m4_vinculos alter column user_id drop not null;
alter table public.m4_vinculos add column if not exists parte_id uuid references public.entidades_juridicas(id);
alter table public.m4_vinculos add column if not exists contratante_entidade_id uuid references public.entidades_juridicas(id);
alter table public.m4_vinculos add column if not exists cargo text;
alter table public.m4_vinculos add column if not exists banco_codigo text;
alter table public.m4_vinculos add column if not exists agencia text;
alter table public.m4_vinculos add column if not exists conta text;
alter table public.m4_vinculos add column if not exists conta_tipo text check (conta_tipo is null or conta_tipo in ('corrente','poupanca','pagamento','salario'));
alter table public.m4_vinculos add column if not exists pix text;
alter table public.m4_vinculos add column if not exists criado_em timestamptz not null default now();
alter table public.m4_vinculos drop constraint if exists m4_vinculos_tipo_vinculo_check;
alter table public.m4_vinculos add constraint m4_vinculos_tipo_vinculo_check check (tipo_vinculo is null or tipo_vinculo in
  ('clt','pj','mei','estagio','jovem_aprendiz','autonomo','terceirizado','socio'));
alter table public.m4_vinculos add constraint m4_vinculos_tem_pessoa check (user_id is not null or parte_id is not null);
create index if not exists m4_vinculos_parte_idx on public.m4_vinculos(parte_id);

-- O vínculo gravado só com o login ganha a pessoa do login sozinho.
create or replace function public.m4_vinculos_parte_do_login() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parte_id is null and new.user_id is not null then
    select p.parte_id into new.parte_id from public.profiles p where p.id = new.user_id;
  end if;
  return new;
end $$;
revoke execute on function public.m4_vinculos_parte_do_login() from public, anon, authenticated;
create trigger m4_vinculos_parte_do_login before insert or update of user_id, parte_id on public.m4_vinculos
  for each row execute function public.m4_vinculos_parte_do_login();

-- Quem pode ver uma parte ─────────────────────────────────────────────────────
-- PJ: o catálogo comum (como hoje: admin da plataforma). PF: a própria pessoa; quem administra um cliente
-- do qual ela é titular, tem vínculo ou atua; e a plataforma (cliente 'm4') só enquanto ela não está em cliente nenhum.
create or replace function public.m4_pode_ver_parte(_uid uuid, _parte uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case (select tipo from public.entidades_juridicas where id = _parte)
    when 'pj' then public.has_role(_uid, 'admin')
    when 'pf' then
         exists (select 1 from public.profiles p where p.id = _uid and p.parte_id = _parte)
      or exists (select 1 from public.m4_empresas m where m.entidade_id = _parte and public.m4_admin_cliente(_uid, m.id))
      or exists (select 1 from public.m4_vinculos v where v.parte_id = _parte and public.m4_admin_cliente(_uid, v.empresa_id))
      or exists (select 1 from public.profiles p join public.m4_atuacoes a on a.user_id = p.id
                 where p.parte_id = _parte and public.m4_admin_cliente(_uid, a.empresa_id))
      or (public.m4_admin_cliente(_uid, 'm4')
          and not exists (select 1 from public.m4_empresas m where m.entidade_id = _parte)
          and not exists (select 1 from public.m4_vinculos v where v.parte_id = _parte)
          and not exists (select 1 from public.profiles p join public.m4_atuacoes a on a.user_id = p.id where p.parte_id = _parte))
    else false end
$$;
revoke execute on function public.m4_pode_ver_parte(uuid, uuid) from public, anon, authenticated;
grant execute on function public.m4_pode_ver_parte(uuid, uuid) to authenticated, service_role;

drop policy if exists entidades_juridicas_admin_le on public.entidades_juridicas;
create policy entidades_juridicas_le on public.entidades_juridicas for select to authenticated
  using (public.m4_pode_ver_parte(auth.uid(), id));

alter table public.m4_pessoas enable row level security;
revoke all on public.m4_pessoas from anon;
create policy m4_pessoas_le on public.m4_pessoas for select to authenticated
  using (public.m4_pode_ver_parte(auth.uid(), parte_id));
-- Escrita só pelo servidor (ficha editada pela própria pessoa ou pelo admin do cliente, conferido no servidor).

drop policy if exists m4_vinculos_ler on public.m4_vinculos;
create policy m4_vinculos_ler on public.m4_vinculos for select to authenticated
  using (user_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.parte_id is not null and p.parte_id = m4_vinculos.parte_id)
      or public.m4_admin_cliente(auth.uid(), empresa_id));

-- B2 dado: o login do Gustavo aponta para a pessoa que ele mesmo cadastrou como titular do cliente (14/12, pela tela).
update public.profiles p set parte_id = m.entidade_id
  from public.m4_empresas m join public.entidades_juridicas e on e.id = m.entidade_id and e.tipo = 'pf'
  join public.m4_atuacoes a on a.empresa_id = m.id and a.cargo = 'diretor'
 where p.id = a.user_id and p.parte_id is null
   and (select count(*) from public.m4_atuacoes a2 where a2.empresa_id = m.id and a2.cargo = 'diretor') = 1;
