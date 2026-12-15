-- 0262 · Fase 1b, Parte A: cliente separado da marca (D-35 a D-38, D-42). SÓ ACRESCENTA; nada é apagado.
-- Hoje cliente e marca dividem a mesma chave («gavioes»): m4_marcas tem PK empresa_id. Isso quebra quando outro
-- franqueado Gaviões virar cliente. Agora:
--   • m4_marca_fichas  : a MARCA, ficha comum (nome, manual, cores, franqueadora). Chave própria = o slug da URL.
--   • m4_franquias     : cliente × marca — relação, royalties e fundo de CADA franqueado (D-35).
--   • m4_unidades.marca_id + histórico da troca de marca (D-37).
--   • o titular do cliente (PF/PJ, D-38) já existe: m4_empresas.entidade_id (aponta para entidades_juridicas).
-- Enquanto as telas ainda gravam em m4_marcas, um gatilho copia cada gravação para a ficha e a franquia; as telas
-- passam a ler o novo no passo seguinte, e m4_marcas se aposenta só depois do «pode publicar».

-- 1) Ficha comum da marca
create table if not exists public.m4_marca_fichas (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  nome text not null,
  cor text check (cor is null or cor ~ '^#[0-9A-Fa-f]{6}$'),
  simbolo text, manual jsonb, slogan text, site text, manual_arquivo text,
  padrao_a_conferir boolean not null default true,
  razao_social text, cnpj text check (cnpj is null or cnpj ~ '^\d{14}$'),
  matriz_razao_social text, matriz_cnpj text,
  sede_cep text, sede_logradouro text, sede_numero text, sede_complemento text, sede_bairro text, sede_cidade text, sede_uf text,
  contato text, contato_nome text, contato_email text, contato_telefone text,
  entidade_id uuid references public.entidades_juridicas(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- 2) Contrato de franquia: cliente × marca
create table if not exists public.m4_franquias (
  empresa_id text not null references public.m4_empresas(id),
  marca_id text not null references public.m4_marca_fichas(id),
  relacao text not null check (relacao in ('franqueadora','propria')),
  royalties_tipo text check (royalties_tipo is null or royalties_tipo in ('fixo','percentual')),
  royalties_valor numeric,
  fundo_tipo text check (fundo_tipo is null or fundo_tipo in ('fixo','percentual')),
  fundo_valor numeric,
  desde date,
  atualizado_em timestamptz not null default now(),
  primary key (empresa_id, marca_id)
);

-- 3) Unidade aponta para a marca; endereço /marca/unidade único dentro da marca (D-21)
alter table public.m4_unidades add column if not exists marca_id text references public.m4_marca_fichas(id);
create unique index if not exists m4_unidades_marca_slug_uk on public.m4_unidades (marca_id, slug)
  where marca_id is not null and slug is not null;

create table if not exists public.m4_unidade_marcas_historico (
  id bigint generated always as identity primary key,
  unidade_id uuid not null references public.m4_unidades(id),
  marca_id text references public.m4_marca_fichas(id),
  ate timestamptz not null default now(),
  trocado_por uuid default auth.uid()
);

-- 4) Cópia do que existe hoje (só a Gaviões tem ficha de marca)
insert into public.m4_marca_fichas (id, nome, cor, simbolo, manual, slogan, site, manual_arquivo, padrao_a_conferir,
  razao_social, cnpj, matriz_razao_social, matriz_cnpj, sede_cep, sede_logradouro, sede_numero, sede_complemento,
  sede_bairro, sede_cidade, sede_uf, contato, contato_nome, contato_email, contato_telefone, entidade_id, atualizado_em)
select m.empresa_id, e.nome, m.cor, m.simbolo, to_jsonb(m.manual), m.slogan, m.site, m.manual_arquivo, coalesce(m.padrao_a_conferir, true),
  m.razao_social, m.cnpj, m.matriz_razao_social, m.matriz_cnpj, m.sede_cep, m.sede_logradouro, m.sede_numero, m.sede_complemento,
  m.sede_bairro, m.sede_cidade, m.sede_uf, m.contato, m.contato_nome, m.contato_email, m.contato_telefone, m.entidade_id,
  coalesce(m.atualizado_em, now())
from public.m4_marcas m join public.m4_empresas e on e.id = m.empresa_id
on conflict (id) do nothing;

insert into public.m4_franquias (empresa_id, marca_id, relacao, royalties_tipo, royalties_valor, fundo_tipo, fundo_valor)
select m.empresa_id, m.empresa_id, m.relacao, m.royalties_tipo, m.royalties_valor, m.fundo_tipo, m.fundo_valor
from public.m4_marcas m
on conflict (empresa_id, marca_id) do nothing;

update public.m4_unidades u set marca_id = u.empresa_id
 where u.marca_id is null and exists (select 1 from public.m4_marca_fichas f where f.id = u.empresa_id);

-- 5) Gatilhos de transição
create or replace function public.m4_marcas_espelhar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.m4_marca_fichas as f (id, nome, cor, simbolo, manual, slogan, site, manual_arquivo, padrao_a_conferir,
    razao_social, cnpj, matriz_razao_social, matriz_cnpj, sede_cep, sede_logradouro, sede_numero, sede_complemento,
    sede_bairro, sede_cidade, sede_uf, contato, contato_nome, contato_email, contato_telefone, entidade_id, atualizado_em)
  values (new.empresa_id, coalesce((select nome from public.m4_empresas where id = new.empresa_id), new.empresa_id),
    new.cor, new.simbolo, to_jsonb(new.manual), new.slogan, new.site, new.manual_arquivo, coalesce(new.padrao_a_conferir, true),
    new.razao_social, new.cnpj, new.matriz_razao_social, new.matriz_cnpj, new.sede_cep, new.sede_logradouro, new.sede_numero,
    new.sede_complemento, new.sede_bairro, new.sede_cidade, new.sede_uf, new.contato, new.contato_nome, new.contato_email,
    new.contato_telefone, new.entidade_id, now())
  on conflict (id) do update set cor = excluded.cor, simbolo = excluded.simbolo, manual = excluded.manual,
    slogan = excluded.slogan, site = excluded.site, manual_arquivo = excluded.manual_arquivo,
    padrao_a_conferir = excluded.padrao_a_conferir, razao_social = excluded.razao_social, cnpj = excluded.cnpj,
    matriz_razao_social = excluded.matriz_razao_social, matriz_cnpj = excluded.matriz_cnpj, sede_cep = excluded.sede_cep,
    sede_logradouro = excluded.sede_logradouro, sede_numero = excluded.sede_numero, sede_complemento = excluded.sede_complemento,
    sede_bairro = excluded.sede_bairro, sede_cidade = excluded.sede_cidade, sede_uf = excluded.sede_uf,
    contato = excluded.contato, contato_nome = excluded.contato_nome, contato_email = excluded.contato_email,
    contato_telefone = excluded.contato_telefone, entidade_id = excluded.entidade_id, atualizado_em = now();
  insert into public.m4_franquias as q (empresa_id, marca_id, relacao, royalties_tipo, royalties_valor, fundo_tipo, fundo_valor)
  values (new.empresa_id, new.empresa_id, new.relacao, new.royalties_tipo, new.royalties_valor, new.fundo_tipo, new.fundo_valor)
  on conflict (empresa_id, marca_id) do update set relacao = excluded.relacao, royalties_tipo = excluded.royalties_tipo,
    royalties_valor = excluded.royalties_valor, fundo_tipo = excluded.fundo_tipo, fundo_valor = excluded.fundo_valor,
    atualizado_em = now();
  return new;
end $$;
drop trigger if exists m4_marcas_espelhar on public.m4_marcas;
create trigger m4_marcas_espelhar after insert or update on public.m4_marcas
  for each row execute function public.m4_marcas_espelhar();

create or replace function public.m4_unidades_marca() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.marca_id is null and exists (select 1 from public.m4_marca_fichas where id = new.empresa_id) then
      new.marca_id := new.empresa_id;
    end if;
  elsif new.marca_id is distinct from old.marca_id then
    insert into public.m4_unidade_marcas_historico (unidade_id, marca_id) values (old.id, old.marca_id);
  end if;
  return new;
end $$;
drop trigger if exists m4_unidades_marca on public.m4_unidades;
create trigger m4_unidades_marca before insert or update of marca_id on public.m4_unidades
  for each row execute function public.m4_unidades_marca();

revoke execute on function public.m4_marcas_espelhar() from public, anon, authenticated;
revoke execute on function public.m4_unidades_marca() from public, anon, authenticated;

-- 6) Quem vê o quê (escrita só pelo servidor)
alter table public.m4_marca_fichas enable row level security;
alter table public.m4_franquias enable row level security;
alter table public.m4_unidade_marcas_historico enable row level security;

create policy m4_marca_fichas_ler on public.m4_marca_fichas for select to authenticated
  using (public.is_approved(auth.uid()) and (
    public.m4_admin_cliente(auth.uid(), 'm4')
    or exists (select 1 from public.m4_franquias f where f.marca_id = m4_marca_fichas.id and public.m4_mesmo_cliente(auth.uid(), f.empresa_id))
    or exists (select 1 from public.m4_unidades u where u.marca_id = m4_marca_fichas.id and public.m4_mesmo_cliente(auth.uid(), u.empresa_id))));
-- royalties e fundo são termo de contrato: só quem administra o cliente (o gerente não vê, como nos contratos da unidade)
create policy m4_franquias_ler on public.m4_franquias for select to authenticated
  using (public.m4_admin_cliente(auth.uid(), empresa_id));
create policy m4_unidade_marcas_historico_ler on public.m4_unidade_marcas_historico for select to authenticated
  using (exists (select 1 from public.m4_unidades u where u.id = unidade_id and public.m4_mesmo_cliente(auth.uid(), u.empresa_id)));

revoke all on public.m4_marca_fichas, public.m4_franquias, public.m4_unidade_marcas_historico from anon;
