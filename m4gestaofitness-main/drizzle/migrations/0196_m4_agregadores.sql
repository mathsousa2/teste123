-- 0196 — Catálogo de agregadores (Gustavo 10/12: «adicione o logo de cada agregador, e crie um banco pra eles»).
-- Antes: lista e planos escritos em src/lib/m4/unidades.ts e um CHECK ('wellhub','totalpass') na
-- m4_unidade_agregadores. Agora: m4_agregadores + m4_agregador_planos, e a coluna aponta para o catálogo
-- (chave estrangeira no lugar do CHECK). Agregador novo = uma linha aqui, sem mexer no código.
-- Logo: arquivo em public/agregadores/<key>.png (favicon oficial pelo serviço de favicons do Google).
-- Planos: site de cada agregador, dezembro de 2026 (os mesmos que estavam no código).
-- Aditiva: nada apagado; m4_unidade_agregadores tinha 0 linhas em 10/12.

create table public.m4_agregadores (
  key text primary key check (key ~ '^[a-z0-9]+$'),
  nome text not null,
  site text,
  logo text,
  ordem int not null,
  criado_em timestamptz not null default now()
);
comment on table public.m4_agregadores is 'Agregadores de academia (Wellhub, TotalPass…). logo = caminho em public/.';

create table public.m4_agregador_planos (
  agregador text not null references public.m4_agregadores(key),
  nome text not null,
  ordem int not null,
  primary key (agregador, nome)
);

alter table public.m4_agregadores enable row level security;
alter table public.m4_agregador_planos enable row level security;
create policy "m4_agregadores ler" on public.m4_agregadores for select to authenticated using (true);
create policy "m4_agregador_planos ler" on public.m4_agregador_planos for select to authenticated using (true);

insert into public.m4_agregadores (key, nome, site, logo, ordem) values
  ('wellhub',   'Wellhub',   'wellhub.com',   '/agregadores/wellhub.png',   1),
  ('totalpass', 'TotalPass', 'totalpass.com', '/agregadores/totalpass.png', 2);

insert into public.m4_agregador_planos (agregador, nome, ordem) values
  ('wellhub', 'Starter', 1),
  ('wellhub', 'Starter+', 2),
  ('wellhub', 'Basic', 3),
  ('wellhub', 'Basic+', 4),
  ('wellhub', 'Silver', 5),
  ('wellhub', 'Silver+', 6),
  ('wellhub', 'Gold', 7),
  ('wellhub', 'Gold+', 8),
  ('wellhub', 'Platinum', 9),
  ('wellhub', 'Diamond', 10),
  ('wellhub', 'Diamond+', 11),
  ('totalpass', 'TP Free', 1),
  ('totalpass', 'TP GO', 2),
  ('totalpass', 'TP1', 3),
  ('totalpass', 'TP1+', 4),
  ('totalpass', 'TP2', 5),
  ('totalpass', 'TP2+', 6),
  ('totalpass', 'TP3', 7),
  ('totalpass', 'TP4', 8),
  ('totalpass', 'TP5', 9),
  ('totalpass', 'TP5+', 10),
  ('totalpass', 'TP6', 11),
  ('totalpass', 'TP7', 12);

alter table public.m4_unidade_agregadores drop constraint m4_unidade_agregadores_agregador_check;
alter table public.m4_unidade_agregadores
  add constraint m4_unidade_agregadores_agregador_fk foreign key (agregador) references public.m4_agregadores(key);
