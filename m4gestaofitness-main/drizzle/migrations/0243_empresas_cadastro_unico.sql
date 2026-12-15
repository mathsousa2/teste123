-- 0243 — Cadastro único de EMPRESAS, etapa 1 (Gustavo 12/12: «primeiro vamos fazer aquela centralização de dados como
-- empresa, depois vamos para parte de cadastro de sócios»). Plano no PDF «M4 · Cadastro único de Empresas — sugestão
-- de ação» (11/12).
--
-- A tabela-mãe é a que JÁ existe: `entidades_juridicas` (a «uma fonte só» do 0189: a unidade lê o CNPJ daqui, e as
-- conexões bancárias do Contas apontam para cá). Ela ganha nome, situação do documento, site, logo, cor e ativo, e
-- passa a aceitar empresa sem CNPJ ainda (banco a cadastrar, fabricante do exterior). CNPJ continua único e com 14
-- dígitos quando existe.
--
-- Categorias são DADO (`m4_empresa_categorias`, como `m4_area_tipos`), e cada empresa pode ter várias
-- (`m4_entidade_categorias`, com os valores próprios da categoria em jsonb).
--
-- As tabelas de hoje ganham `entidade_id` (nulo = ainda não ligada) e continuam funcionando como antes:
-- banco_contrapartes, m4_marcas, m4_empresas, m4_agregadores, m4_catalogo_marcas. Nada é apagado nem renomeado.
--
-- Preenchimento (idempotente): as 5 entidades de hoje recebem nome e categorias; as contrapartes com CNPJ viram empresas
-- (juntando pelo CNPJ com as que já existem); a franqueadora sai de dentro de m4_marcas; a M4 sai de m4_empresas; os 16
-- bancos e os 4 sistemas de gestão saem da lista fixa do código (src/lib/m4/unidades.ts) com o mesmo logo e cor, CNPJ
-- «a cadastrar». O catálogo de equipamentos fica para a etapa 5 (só ganha a coluna).
--
-- Reverter: drop das colunas novas e das 2 tabelas novas; `delete` das entidades criadas aqui (criada_em desta
-- migração, sem conexão bancária); `alter column cnpj/razao_social set not null` só se nenhuma ficou sem.

alter table public.entidades_juridicas
  alter column cnpj drop not null,
  alter column razao_social drop not null,
  add column if not exists nome text,
  add column if not exists documento text not null default 'cnpj',
  add column if not exists site text,
  add column if not exists logo text,
  add column if not exists cor text,
  add column if not exists ativo boolean not null default true,
  add column if not exists atualizado_em timestamptz not null default now();

update public.entidades_juridicas set nome = coalesce(nullif(trim(apelido), ''), razao_social) where nome is null;
alter table public.entidades_juridicas alter column nome set not null;
alter table public.entidades_juridicas
  add constraint entidades_juridicas_documento_conhecido check (documento in ('cnpj', 'exterior', 'a_cadastrar')),
  add constraint entidades_juridicas_cnpj_se_documento check (documento <> 'cnpj' or cnpj is not null);
comment on column public.entidades_juridicas.documento is 'cnpj = CNPJ preenchido · exterior = empresa sem CNPJ · a_cadastrar = falta o CNPJ.';
comment on column public.entidades_juridicas.nome is 'Nome de uso (o que aparece na tela). Razão social é o nome do documento.';

create table if not exists public.m4_empresa_categorias (
  slug text primary key,
  nome text not null,
  campos jsonb not null default '[]'::jsonb,
  ordem smallint not null,
  ativo boolean not null default true
);
comment on table public.m4_empresa_categorias is 'Categorias de empresa (academia, franqueadora, banco…) e os campos que cada uma acrescenta: [{k, rotulo}].';

create table if not exists public.m4_entidade_categorias (
  entidade_id uuid not null references public.entidades_juridicas(id),
  categoria text not null references public.m4_empresa_categorias(slug),
  valores jsonb not null default '{}'::jsonb,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (entidade_id, categoria)
);
comment on table public.m4_entidade_categorias is 'Categorias de cada empresa (várias por empresa) e os valores dos campos da categoria. Tirar = ativo false.';

alter table public.m4_empresa_categorias enable row level security;
alter table public.m4_entidade_categorias enable row level security;
create policy m4_empresa_categorias_ler on public.m4_empresa_categorias for select to authenticated using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_entidade_categorias_ler on public.m4_entidade_categorias for select to authenticated using (has_role(auth.uid(), 'admin'::app_role));

alter table public.banco_contrapartes add column if not exists entidade_id uuid references public.entidades_juridicas(id);
alter table public.m4_marcas add column if not exists entidade_id uuid references public.entidades_juridicas(id);
alter table public.m4_empresas add column if not exists entidade_id uuid references public.entidades_juridicas(id);
alter table public.m4_agregadores add column if not exists entidade_id uuid references public.entidades_juridicas(id);
alter table public.m4_catalogo_marcas add column if not exists entidade_id uuid references public.entidades_juridicas(id);
comment on column public.banco_contrapartes.entidade_id is 'Empresa do cadastro único (0243). Nulo = pessoa ou ainda não ligada.';

insert into public.m4_empresa_categorias (slug, nome, campos, ordem) values
  ('plataforma', 'Plataforma M4', '[]', 1),
  ('academia', 'Academia', '[]', 2),
  ('grupo', 'Empresa do grupo', '[{"k":"papel","rotulo":"Papel no grupo"}]', 3),
  ('franqueadora', 'Franqueadora', '[]', 4),
  ('financeira', 'Instituição financeira', '[{"k":"compe","rotulo":"Código do banco (COMPE)"},{"k":"tipo","rotulo":"Tipo"}]', 5),
  ('sistema', 'Sistema de gestão', '[]', 6),
  ('agregador', 'Agregador', '[]', 7),
  ('fabricante', 'Fabricante', '[{"k":"pais","rotulo":"País de origem"}]', 8),
  ('fornecedor', 'Fornecedor', '[{"k":"contato","rotulo":"Contato comercial"},{"k":"desconto","rotulo":"Desconto sobre tabela"}]', 9),
  ('importadora', 'Importadora', '[{"k":"exclusiva","rotulo":"Exclusiva de"}]', 10),
  ('prestador', 'Prestador de serviço', '[{"k":"servico","rotulo":"Serviço"}]', 11),
  ('locador', 'Proprietário de imóvel', '[]', 12)
on conflict (slug) do nothing;

-- Contrapartes com CNPJ que ainda não são entidade (Wellhub, TotalPass, Mercado Pago, fornecedores).
insert into public.entidades_juridicas (razao_social, cnpj, apelido, nome, documento)
select c.nome, c.documento, c.apelido, coalesce(nullif(trim(c.apelido), ''), c.nome), 'cnpj'
from public.banco_contrapartes c
where length(c.documento) = 14 and not exists (select 1 from public.entidades_juridicas e where e.cnpj = c.documento);
update public.banco_contrapartes c set entidade_id = e.id from public.entidades_juridicas e where e.cnpj = c.documento and c.entidade_id is null;

-- M4 (de m4_empresas) e a franqueadora (de dentro de m4_marcas).
insert into public.entidades_juridicas (razao_social, cnpj, nome, documento)
select coalesce(m.razao_social, m.nome), m.cnpj, m.nome, 'cnpj' from public.m4_empresas m
where m.id = 'm4' and m.cnpj ~ '^[0-9]{14}$' and not exists (select 1 from public.entidades_juridicas e where e.cnpj = m.cnpj);
update public.m4_empresas m set entidade_id = e.id from public.entidades_juridicas e where m.id = 'm4' and e.cnpj = m.cnpj and m.entidade_id is null;

insert into public.entidades_juridicas (razao_social, cnpj, nome, documento, site)
select k.razao_social, k.cnpj, 'Gaviões (franqueadora)', 'cnpj', k.site from public.m4_marcas k
where k.relacao = 'franqueadora' and k.cnpj ~ '^[0-9]{14}$' and not exists (select 1 from public.entidades_juridicas e where e.cnpj = k.cnpj);
update public.m4_marcas k set entidade_id = e.id from public.entidades_juridicas e where e.cnpj = k.cnpj and k.entidade_id is null;

-- Bancos da lista fixa (mesmo logo e cor). Mercado Pago já veio das contrapartes: só ganha a categoria.
insert into public.entidades_juridicas (nome, documento, logo, cor)
select b.nome, 'a_cadastrar', b.logo, b.cor
from (values
  ('341', 'Itaú', '/bancos/341.svg', '#EC7000'), ('237', 'Bradesco', '/bancos/237.svg', '#CC092F'),
  ('033', 'Santander', '/bancos/033.svg', '#EC0000'), ('001', 'Banco do Brasil', '/bancos/001.svg', '#FCF800'),
  ('104', 'Caixa', '/bancos/104.svg', '#005CA9'), ('260', 'Nubank', '/bancos/260.svg', '#820AD1'),
  ('077', 'Inter', '/bancos/077.svg', '#FF7A00'), ('336', 'C6 Bank', '/bancos/336.svg', '#242424'),
  ('208', 'BTG Pactual', '/bancos/208.svg', '#0B2D57'), ('422', 'Safra', '/bancos/422.png', '#00205B'),
  ('756', 'Sicoob', '/bancos/756.png', '#003641'), ('748', 'Sicredi', '/bancos/748.svg', '#3FA110'),
  ('197', 'Stone', '/bancos/197.png', '#00A868'), ('290', 'PagBank', '/bancos/290.svg', '#1BB99A'),
  ('403', 'Cora', '/bancos/403.png', '#FE3E6D')
) as b(compe, nome, logo, cor)
where not exists (
  select 1 from public.m4_entidade_categorias ec where ec.categoria = 'financeira' and ec.valores->>'compe' = b.compe
);
update public.entidades_juridicas set logo = coalesce(logo, '/bancos/323.svg'), cor = coalesce(cor, '#00B1EA') where cnpj = '10573521000191';

-- Sistemas de gestão da lista fixa (mesmo logo).
insert into public.entidades_juridicas (nome, documento, logo)
select s.nome, 'a_cadastrar', s.logo
from (values ('EVO', '/sistemas/evo.png'), ('Pacto', '/sistemas/pacto.png'), ('Tecnofit', '/sistemas/tecnofit.png'), ('Next Fit', '/sistemas/nextfit.webp')) as s(nome, logo)
where not exists (
  select 1 from public.m4_entidade_categorias ec join public.entidades_juridicas e on e.id = ec.entidade_id
  where ec.categoria = 'sistema' and e.nome = s.nome
);

-- Agregadores do catálogo ligam à empresa das contrapartes (mesmo nome de uso).
update public.m4_agregadores a set entidade_id = e.id from public.entidades_juridicas e where e.nome = a.nome and a.entidade_id is null;
update public.entidades_juridicas e set logo = coalesce(e.logo, a.logo), site = coalesce(e.site, a.site) from public.m4_agregadores a where a.entidade_id = e.id;

-- Categorias de cada empresa.
insert into public.m4_entidade_categorias (entidade_id, categoria, valores)
select e.id, c.cat, c.valores
from public.entidades_juridicas e
join (values
  ('ACADEMIA RIO DAS PEDRAS LTDA', 'academia', '{}'::jsonb), ('ACADEMIA RIO DAS PEDRAS LTDA', 'grupo', '{}'::jsonb),
  ('ACADEMIA ARICANDUVA LTDA', 'academia', '{}'::jsonb), ('ACADEMIA ARICANDUVA LTDA', 'grupo', '{}'::jsonb),
  ('ACADEMIA X 4 LTDA', 'academia', '{}'::jsonb), ('ACADEMIA X 4 LTDA', 'grupo', '{}'::jsonb),
  ('LEPADA PRODUTOS ALIMENTICIOS LTDA', 'grupo', '{"papel":"recebe os débitos dos dois FGI"}'::jsonb),
  ('INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO LTDA', 'grupo', '{"papel":"titular dos financiamentos FGI 2 milhões e FGI 600 mil"}'::jsonb),
  ('MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA', 'financeira', '{"compe":"323","tipo":"instituição de pagamento"}'::jsonb),
  ('MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA', 'fornecedor', '{}'::jsonb),
  ('RODRIGO DEL RIO BARJA ENGENHARIA', 'prestador', '{"servico":"engenharia"}'::jsonb)
) as c(razao, cat, valores) on e.razao_social = c.razao
on conflict do nothing;

insert into public.m4_entidade_categorias (entidade_id, categoria)
select c.entidade_id, case c.tipo when 'agregador' then 'agregador' when 'franqueadora' then 'franqueadora' else 'fornecedor' end
from public.banco_contrapartes c
where c.entidade_id is not null and c.tipo in ('agregador', 'fornecedor', 'franqueadora')
  and c.apelido not in ('Del Rio Engenharia', 'Mercado Pago')
on conflict do nothing;

insert into public.m4_entidade_categorias (entidade_id, categoria) select entidade_id, 'plataforma' from public.m4_empresas where id = 'm4' and entidade_id is not null on conflict do nothing;
insert into public.m4_entidade_categorias (entidade_id, categoria) select entidade_id, 'franqueadora' from public.m4_marcas where relacao = 'franqueadora' and entidade_id is not null on conflict do nothing;

insert into public.m4_entidade_categorias (entidade_id, categoria, valores)
select e.id, 'financeira', jsonb_build_object('compe', b.compe, 'tipo', 'banco')
from public.entidades_juridicas e
join (values ('341', 'Itaú'), ('237', 'Bradesco'), ('033', 'Santander'), ('001', 'Banco do Brasil'), ('104', 'Caixa'), ('260', 'Nubank'),
             ('077', 'Inter'), ('336', 'C6 Bank'), ('208', 'BTG Pactual'), ('422', 'Safra'), ('756', 'Sicoob'), ('748', 'Sicredi'),
             ('197', 'Stone'), ('290', 'PagBank'), ('403', 'Cora')) as b(compe, nome)
  on e.nome = b.nome and e.documento = 'a_cadastrar'
on conflict do nothing;

insert into public.m4_entidade_categorias (entidade_id, categoria)
select e.id, 'sistema' from public.entidades_juridicas e
where e.nome in ('EVO', 'Pacto', 'Tecnofit', 'Next Fit') and e.documento = 'a_cadastrar'
on conflict do nothing;
