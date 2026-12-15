-- 0215 — Categorias de equipamento do Catálogo M4 e do inventário da unidade (Gustavo 10/12/2026).
-- Decidido na conversa: «máquina» vira EQUIPAMENTO; árvore Treino › Musculação › {máquinas, bancos, racks, peso-livre,
-- armazenamento} · Cardio · Lutas · Funcional · Pilates, e os tipos Climatização, Informática, Controle de acesso,
-- Som e imagem, Infraestrutura. «por peça e quantidade depende da categoria do inventário» → coluna controle na
-- categoria (NULL = a definir: lutas/funcional/pilates aguardam a divisão aparelhos × acessórios).
-- Regra racks × armazenamento: treina nele → racks; só guarda peso → armazenamento (o nome do fabricante não decide).
-- Conjugado com duas funções (cross over + smith): «responde pelas 2» → uma categoria principal (endereço, número,
-- QR) e outras em que o equipamento também responde (principal = false).
-- Só ACRESCENTA: duas tabelas novas; care_products e care_product_specs ficam intactas (sector continua).
-- Reversível: drop das duas tabelas.

create table public.care_categorias (
  slug text primary key,
  nome text not null,
  pai text references public.care_categorias(slug),
  controle text check (controle in ('peca','quantidade')),
  ordem int not null default 0
);

insert into public.care_categorias (slug, nome, pai, controle, ordem) values
  ('treino', 'Treino', null, null, 10),
  ('treino/musculacao', 'Musculação', 'treino', null, 11),
  ('treino/musculacao/maquinas', 'Máquinas', 'treino/musculacao', 'peca', 12),
  ('treino/musculacao/bancos', 'Bancos', 'treino/musculacao', 'peca', 13),
  ('treino/musculacao/racks', 'Racks', 'treino/musculacao', 'peca', 14),
  ('treino/musculacao/peso-livre', 'Peso livre', 'treino/musculacao', 'quantidade', 15),
  ('treino/musculacao/armazenamento', 'Armazenamento', 'treino/musculacao', 'peca', 16),
  ('treino/cardio', 'Cardio', 'treino', 'peca', 20),
  ('treino/lutas', 'Lutas', 'treino', null, 30),
  ('treino/funcional', 'Funcional', 'treino', null, 40),
  ('treino/pilates', 'Pilates', 'treino', null, 50),
  ('climatizacao', 'Climatização', null, 'peca', 60),
  ('informatica', 'Informática', null, 'peca', 70),
  ('controle-de-acesso', 'Controle de acesso', null, 'peca', 80),
  ('som-e-imagem', 'Som e imagem', null, 'peca', 90),
  ('infraestrutura', 'Infraestrutura', null, 'peca', 100);

create table public.care_product_categorias (
  product_id uuid not null references public.care_products(id) on delete cascade,
  categoria text not null references public.care_categorias(slug),
  principal boolean not null default false,
  primary key (product_id, categoria)
);
create unique index care_product_categorias_uma_principal on public.care_product_categorias (product_id) where principal;
create index care_product_categorias_categoria on public.care_product_categorias (categoria);

alter table public.care_categorias enable row level security;
alter table public.care_product_categorias enable row level security;
revoke all on public.care_categorias, public.care_product_categorias from public, anon;
create policy care_categorias_read on public.care_categorias for select to authenticated using (public.care_can_see_catalog(auth.uid()));
create policy care_categorias_write on public.care_categorias for all to authenticated using (public.care_can_edit_catalog(auth.uid())) with check (public.care_can_edit_catalog(auth.uid()));
create policy care_product_categorias_read on public.care_product_categorias for select to authenticated using (public.care_can_see_catalog(auth.uid()));
create policy care_product_categorias_write on public.care_product_categorias for all to authenticated using (public.care_can_edit_catalog(auth.uid())) with check (public.care_can_edit_catalog(auth.uid()));

-- Principal: classificação por regra (setor + família + nome), conferida item a item nas dúvidas (fotos: Rack Personal,
-- Power Personal, Universe Wall 2/3 DAP; Agachamento Livre Le Forzz = LFI-021 squat rack pelo endereço da foto).
insert into public.care_product_categorias (product_id, categoria, principal)
select id, cat, true from (
  select p.id, case
    when p.sector::text='cardio' then case when p.name ~* '^suporte para' then null else 'treino/cardio' end
    when p.name ~* 'hack squat' then 'treino/musculacao/maquinas'
    when p.name ~* '^(cross over com smith|estação com smith)$' then 'treino/musculacao/maquinas'
    when p.name ~* '^universe wall [23] dap' then 'treino/musculacao/maquinas'
    when p.name ~* '^banco de supino reto \+ suporte de agachamento' then 'treino/musculacao/bancos'
    when p.name ~* 'reformer' then 'treino/pilates'
    when p.name ~* '(rack de 10 barras|storewall|armazenamento (duplo|triplo)|estação de armazenamento|carrinho de acess|anilheiro de 8 pinos)' then 'treino/musculacao/armazenamento'
    when p.name ~* '(plataforma de alongamento|flexability|connexus|trenó|caixa glutebuilder|espaldar|coluna de ancoragem)' then 'treino/funcional'
    when p.name ~* '(rack|suporte|árvore|arvore|tree|storage|componente de rack)' and p.name ~* '(halter|dumbbell|anilha|weight tree|barbell|rack de barras|suporte de barras|barras \(em pé\)|barras montadas|barras e acess|kettlebell|acess[oó]rio|accessory|bola|medicine|colchonete|pegador|beauty bell|anilheiro|vertical de barras|storage|universal)' and p.name !~* '(agachamento|squat|cage|half|meio rack|meios racks|gaiola|smith|perimeter|universe)' then 'treino/musculacao/armazenamento'
    when p.name ~* 'storage' and p.name !~* '(perimeter|universe)' then 'treino/musculacao/armazenamento'
    when p.name ~* '(plataforma|platform|\ySVA\y)' then 'treino/musculacao/racks'
    when p.name ~* '(universe|smith|multipower|gaiola|power (rack|cage)|half rack|meio rack|meios racks|squat rack|rack de agachamento|suporte (de |para )?agachamento|meio suporte agachamento|cage|freedom rack|motion rack|multi rack|\yrig\y|double rack|power personal|rack personal|^agachamento livre$)' or coalesce(s.familia,'') ~ '^rck_' then 'treino/musculacao/racks'
    when p.sector::text='peso_livre' and p.name ~* 'puxador' then 'treino/musculacao/peso-livre'
    when p.sector::text='peso_livre' and p.name ~* '(remada cavalinho|panturrilha sentado|estação de cabos|estação de força|rotação de tronco)' then 'treino/musculacao/maquinas'
    when p.sector::text='peso_livre' and p.name ~* '(back extension|glute ham|elevação de pernas|leg raise|paralela|military press|assento portátil|^stool$|sissy|graviton livre|suporte remada)' then 'treino/musculacao/bancos'
    when p.name ~* '(banco|bench|scott|ghd|lombar|hiperextens|abdominal|supino|preacher)' and p.name !~* '(máquina|machine)' and (p.sector::text='peso_livre' or coalesce(s.familia,'') ~ '^(sup_banco|cor_banco|biceps_banco)') then 'treino/musculacao/bancos'
    when p.sector::text='peso_livre' and p.name ~* '(halter|dumbbell|anilha|plate|barra|\ybar\y|kettlebell|medicine|bumper|pegador|corda|bola)' then 'treino/musculacao/peso-livre'
    when p.sector::text='musculacao' then 'treino/musculacao/maquinas'
  end as cat
  from public.care_products p left join public.care_product_specs s on s.product_id = p.id
) x where cat is not null;

-- «Responde também por»: conjugados com duas funções.
insert into public.care_product_categorias (product_id, categoria, principal)
select p.id, v.cat, false
  from public.care_products p
  join (values
    ('^(cross over com smith|estação com smith)$', 'treino/musculacao/racks'),
    ('^banco de supino reto \+ suporte de agachamento', 'treino/musculacao/racks'),
    ('^power personal$', 'treino/musculacao/bancos'),
    ('^smith com hack$', 'treino/musculacao/maquinas'),
    ('^functional trainer\+(half|full) cage squat rack$', 'treino/musculacao/maquinas'),
    ('c/ armazenamento', 'treino/musculacao/armazenamento'),
    ('^universe (cube|wall [0-9]) .*dap', 'treino/musculacao/maquinas'),
    ('^universe wall [23] dap', 'treino/musculacao/armazenamento')
  ) as v(padrao, cat) on p.name ~* v.padrao
 where not exists (select 1 from public.care_product_categorias c where c.product_id = p.id and c.categoria = v.cat)
on conflict do nothing;

comment on table public.care_categorias is 'Árvore de categorias de equipamento (Catálogo M4 e inventário da unidade). controle = peca (número e QR) ou quantidade; NULL = a definir.';
comment on table public.care_product_categorias is 'Categoria de cada equipamento do catálogo: uma principal (endereço, número, QR) e as outras em que o conjugado também responde.';
