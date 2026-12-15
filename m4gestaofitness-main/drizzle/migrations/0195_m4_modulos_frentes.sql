-- Catálogo de módulos e frentes no banco (10/12/2026, Gustavo: «não é válido criar um banco apenas
-- para os módulos contendo identidade de cada módulo e nome?» → «pode fazer»).
-- O banco passa a CONFERIR as chaves que já guardava em texto solto. Cor, ícone, rotas e tema do
-- e-mail continuam no código (src/lib/modules/registry.ts): mudam junto com o site. O arame
-- src/lib/modules/__tests__/catalogoModulos.test.ts compara estas linhas com o registro.
-- Aditiva: duas tabelas novas, duas chaves estrangeiras e um gatilho. Nada apagado; todos os
-- valores gravados hoje foram conferidos antes (só finance/care/human/legal/supply e as 8 frentes).

create table public.m4_modulos (
  key text primary key,
  nome text not null,
  ia text,
  endereco text not null unique check (endereco ~ '^[a-z]+$'),
  situacao text not null check (situacao in ('em_uso', 'em_breve', 'em_criacao')),
  ordem int not null,
  criado_em timestamptz not null default now()
);
comment on table public.m4_modulos is 'Um módulo do M4 por linha. key = chave do registry.ts; endereco = pedaço da URL do painel (/gavioes/aricanduva/<endereco>).';

insert into public.m4_modulos (key, nome, ia, endereco, situacao, ordem) values
  ('finance',     'M4 Contas',   'Mensa',    'contas',      'em_uso',     1),
  ('care',        'M4 Zelo',     'Norma',    'zelo',        'em_uso',     2),
  ('human',       'M4 Equipe',   'Auriga',   'equipe',      'em_uso',     3),
  ('legal',       'M4 Acordo',   'Libra',    'acordo',      'em_uso',     4),
  ('supply',      'M4 Insumo',   'Eridanus', 'insumo',      'em_breve',   5),
  ('alcance',     'M4 Alcance',  'Sagita',   'alcance',     'em_breve',   6),
  ('comunicacao', 'Comunicação', null,       'comunicacao', 'em_criacao', 7);

create table public.m4_frentes (
  key text primary key,
  modulo text not null references public.m4_modulos(key),
  nome text not null,
  ordem int not null
);
comment on table public.m4_frentes is 'Pedaço de um módulo com nível próprio no cargo (Zelo · Equipamentos, Zelo · Estrutura…). Espelha FRENTES de src/lib/m4/cadastro.ts.';

insert into public.m4_frentes (key, modulo, nome, ordem) values
  ('contas',            'finance', 'Contas',              1),
  ('zelo_equipamentos', 'care',    'Zelo · Equipamentos', 2),
  ('zelo_estrutura',    'care',    'Zelo · Estrutura',    3),
  ('equipe',            'human',   'Equipe',              4),
  ('insumo',            'supply',  'Insumo',              5),
  ('acordo',            'legal',   'Acordo',              6),
  ('alcance_comercial', 'alcance', 'Alcance · Comercial', 7),
  ('alcance_marketing', 'alcance', 'Alcance · Marketing', 8);

-- Catálogo: quem entra lê; ninguém grava pelo navegador (só migration / service_role).
alter table public.m4_modulos enable row level security;
alter table public.m4_frentes enable row level security;
create policy "m4_modulos ler" on public.m4_modulos for select to authenticated using (true);
create policy "m4_frentes ler" on public.m4_frentes for select to authenticated using (true);

-- As colunas que já guardavam a chave passam a ser conferidas.
alter table public.m4_cargo_niveis
  add constraint m4_cargo_niveis_frente_fk foreign key (frente) references public.m4_frentes(key);
alter table public.m4_atuacao_modulos
  add constraint m4_atuacao_modulos_modulo_fk foreign key (modulo) references public.m4_modulos(key);

-- Listas (text[]) não aceitam chave estrangeira: um gatilho confere cada item.
create or replace function public.m4_conferir_lista_modulos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fora text;
begin
  select m into fora
  from unnest(coalesce(new.modulos, '{}'::text[])) as m
  where not exists (select 1 from public.m4_modulos x where x.key = m)
  limit 1;
  if fora is not null then
    raise exception 'Módulo «%» não existe em m4_modulos.', fora using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function public.m4_conferir_lista_modulos() from public, anon, authenticated;
grant execute on function public.m4_conferir_lista_modulos() to service_role;

create trigger m4_cargos_conferir_modulos before insert or update of modulos on public.m4_cargos
  for each row execute function public.m4_conferir_lista_modulos();
create trigger m4_empresas_conferir_modulos before insert or update of modulos on public.m4_empresas
  for each row execute function public.m4_conferir_lista_modulos();
create trigger m4_unidades_conferir_modulos before insert or update of modulos on public.m4_unidades
  for each row execute function public.m4_conferir_lista_modulos();
