-- 0187: Pessoas e acessos — o pré-cadastro e o convite até a pessoa aceitar.
--
-- Quem administra cadastra a pessoa (nome, CPF, celular, e-mail opcional, quem contrata,
-- onde atua, cargo, unidades). Sai um convite com token próprio (só o hash fica aqui).
-- Ao aceitar, a pessoa confirma o CPF e cria e-mail e senha; o servidor cria a conta e
-- `m4_cadastro_ativar` grava, numa transação, perfil aprovado + vínculo + atuação.
-- Nada se apaga: cancelar é status.
-- Simplificação declarada: a conferência de RH/jurídico e a assinatura do contrato vêm
-- depois; por ora o aceite já deixa a pessoa «Ativo».

create table if not exists public.m4_cadastros (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) >= 2),
  cpf text not null check (cpf ~ '^[0-9]{11}$'),
  pais text not null default 'BR' check (pais ~ '^[A-Z]{2}$'),
  celular text check (celular is null or celular ~ '^\+[0-9]{8,15}$'),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contratante_empresa_id text not null references public.m4_empresas(id),
  contratante_unidade_id uuid references public.m4_unidades(id),
  tipo_vinculo text not null check (tipo_vinculo in
    ('clt','pj','mei','estagio','jovem_aprendiz','autonomo','terceirizado')),
  inicio date,
  empresa_id text not null references public.m4_empresas(id),
  cargo text not null references public.m4_cargos(key),
  todas_unidades boolean not null default false,
  unidades uuid[] not null default '{}',
  status text not null default 'convite_enviado'
    check (status in ('convite_enviado','ativo','cancelado')),
  token_hash text unique,
  expira_em timestamptz,
  convite_por_email boolean not null default false,
  user_id uuid references public.profiles(id) on delete set null,
  criado_por uuid references public.profiles(id),
  criado_em timestamptz not null default now(),
  aceito_em timestamptz,
  cancelado_em timestamptz,
  check (status <> 'ativo' or user_id is not null),
  check (status <> 'convite_enviado' or (token_hash is not null and expira_em is not null))
);

-- Um convite em aberto por CPF.
create unique index if not exists m4_cadastros_um_aberto_por_cpf
  on public.m4_cadastros (cpf) where status = 'convite_enviado';

alter table public.m4_cadastros enable row level security;

-- Leitura só para quem administra o M4; escrita só pelo servidor (service_role).
drop policy if exists m4_cadastros_ler on public.m4_cadastros;
create policy m4_cadastros_ler on public.m4_cadastros
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

-- O vínculo guarda quem contrata e como.
alter table public.m4_vinculos
  add column if not exists contratante_unidade_id uuid references public.m4_unidades(id),
  add column if not exists tipo_vinculo text check (tipo_vinculo is null or tipo_vinculo in
    ('clt','pj','mei','estagio','jovem_aprendiz','autonomo','terceirizado'));

-- Ativação: tudo ou nada. Chamada pelo servidor depois de criar a conta.
create or replace function public.m4_cadastro_ativar(_cadastro uuid, _uid uuid, _celular text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  c public.m4_cadastros;
  _at uuid;
begin
  select * into c from public.m4_cadastros where id = _cadastro for update;
  if not found then raise exception 'cadastro não encontrado'; end if;
  if c.status <> 'convite_enviado' then raise exception 'convite já usado ou cancelado'; end if;
  if c.expira_em < now() then raise exception 'convite vencido'; end if;

  update public.profiles
     set display_name = c.nome,
         status = 'approved'::public.account_status,
         approved_at = coalesce(approved_at, now()),
         approved_by = coalesce(approved_by, c.criado_por),
         phone = coalesce(_celular, c.celular, phone)
   where id = _uid;
  if not found then raise exception 'perfil da conta nova não existe'; end if;

  insert into public.m4_vinculos (user_id, empresa_id, desde, contratante_unidade_id, tipo_vinculo)
  values (_uid, c.contratante_empresa_id, c.inicio, c.contratante_unidade_id, c.tipo_vinculo);

  insert into public.m4_atuacoes (user_id, empresa_id, cargo, todas_unidades, criado_por)
  values (_uid, c.empresa_id, c.cargo, c.todas_unidades, c.criado_por)
  on conflict (user_id, empresa_id) do update
     set cargo = excluded.cargo, todas_unidades = excluded.todas_unidades
  returning id into _at;

  insert into public.m4_atuacao_unidades (atuacao_id, unidade_id)
  select _at, u from unnest(c.unidades) u
  on conflict do nothing;

  update public.m4_cadastros
     set status = 'ativo', user_id = _uid, aceito_em = now(), token_hash = null
   where id = _cadastro;
end $$;

revoke all on function public.m4_cadastro_ativar(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.m4_cadastro_ativar(uuid, uuid, text) to service_role;
