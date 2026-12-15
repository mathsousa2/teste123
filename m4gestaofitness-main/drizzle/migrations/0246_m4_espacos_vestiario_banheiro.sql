-- 0246 — Espaços dentro de vestiários e banheiros (Gustavo 11–12/12/2026; desenho fechado no mockup tela-teste-espacos).
-- «acho que ja esta pronto vestiário espaço ficou bem definido»; banheiro «só nao tem boxes para banho mas pode ter cabine
-- sanitária/mictórios»; peças sem número próprio (a posição identifica: «Bancada 1 · cuba 4»); número e QR só no espaço;
-- armários com numeração contínua e «começa em»; PNE da área calculado pelos espaços; laudo PNE no Acordo › Licenças;
-- aquecimento de água é da INSTALAÇÃO do imóvel (até Imóveis › Instalações existir, fica na área: m4_unidade_areas.aquecimento).
--
-- 1. m4_espaco_tipos: o catálogo dos tipos de espaço — kit, kit PNE, a escolha que acrescenta peça, variantes e em quais
--    tipos de área entra. É DADO: kit novo é update, não código. Cada item do kit diz a categoria do inventário.
-- 2. m4_area_espacos: os espaços de cada área, numerados por (área, tipo) — o número nunca volta (sai = ativo false).
-- 3. m4_unidade_areas.aquecimento (provisório, ver acima).
-- 4. care_categorias: Predial › Louças e metais e Predial › Armários de vestiário (contados por quantidade: sem número).
-- 5. m4_acordo_subcategorias: «Laudo de acessibilidade (PNE)» em Licenças.
-- Aditiva. Reverter: ativo = false nos tipos; as tabelas novas não têm dado de unidade.

create table public.m4_espaco_tipos (
  slug text primary key check (slug ~ '^[a-z_]+$'),
  nome text not null,
  prefixo text not null,
  forma text not null check (forma in ('kit', 'bancada', 'armarios')),
  aceita_pne boolean not null default false,
  kit jsonb not null default '[]' check (jsonb_typeof(kit) = 'array'),
  kit_pne jsonb not null default '[]' check (jsonb_typeof(kit_pne) = 'array'),
  escolha jsonb check (escolha is null or jsonb_typeof(escolha) = 'object'),
  variantes text[] not null default '{}',
  areas text[] not null,
  ordem smallint not null,
  ativo boolean not null default true
);
comment on table public.m4_espaco_tipos is 'Tipos de espaço dentro de uma área (vestiário/banheiro). kit/kit_pne = [{item, categoria}]; escolha = {chave, rotulo, da_area?, opcoes:[{nome, peca, categoria}]}; forma bancada/armarios tem regras próprias no código (src/lib/m4/espacos.ts). areas = slugs de m4_area_tipos.';

create table public.m4_area_espacos (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.m4_unidade_areas(id),
  tipo text not null references public.m4_espaco_tipos(slug),
  numero smallint not null check (numero > 0),
  pne boolean not null default false,
  variante text,
  escolha text,
  formato text check (formato is null or formato in ('individuais', 'coletiva')),
  cubas smallint check (cubas is null or cubas between 0 and 60),
  ralos smallint check (ralos is null or ralos between 0 and 60),
  extras jsonb not null default '{}' check (jsonb_typeof(extras) = 'object'),
  portas smallint check (portas is null or portas between 0 and 500),
  comeca_em smallint check (comeca_em is null or comeca_em between 1 and 9999),
  fechadura text check (fechadura is null or fechadura in ('cadeado', 'chave', 'eletronica')),
  acessos text[] not null default '{}',
  pne_conferido_em date,
  pne_conferido_por text check (pne_conferido_por is null or char_length(btrim(pne_conferido_por)) between 1 and 120),
  ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (area_id, tipo, numero)
);
create index m4_area_espacos_area on public.m4_area_espacos (area_id) where ativo;
comment on table public.m4_area_espacos is 'Espaço numerado dentro de uma área (Cabine sanitária 2, Bloco de armários 1). O número não se reaproveita: sair = ativo false. As peças saem do tipo (kit) + destas escolhas, com a posição; não têm número próprio.';

alter table public.m4_espaco_tipos enable row level security;
alter table public.m4_area_espacos enable row level security;
create policy m4_espaco_tipos_ler on public.m4_espaco_tipos for select to authenticated using (has_role(auth.uid(), 'admin'::app_role));
create policy m4_area_espacos_ler on public.m4_area_espacos for select to authenticated using (has_role(auth.uid(), 'admin'::app_role));

alter table public.m4_unidade_areas
  add column aquecimento text check (aquecimento is null or aquecimento in ('eletrico', 'central_gas', 'central_solar', 'solar_apoio_gas', 'bomba_calor'));
comment on column public.m4_unidade_areas.aquecimento is 'Provisório (0246): aquecimento de água da instalação do imóvel. Sai para Imóveis › Instalações quando existir.';

insert into public.care_categorias (slug, nome, pai, controle, ordem) values
  ('predial/loucas-e-metais', 'Louças e metais', 'predial', 'quantidade', 10),
  ('predial/armarios-vestiario', 'Armários de vestiário', 'predial', 'quantidade', 20)
on conflict (slug) do nothing;

insert into public.m4_acordo_subcategorias (key, categoria, nome, escopo, perfil, ordem) values
  ('lic_acessibilidade', 'licencas', 'Laudo de acessibilidade (PNE)', 'academia', null, 7)
on conflict (key) do nothing;

-- Os kits são os do mockup fechado em 11–12/12 («1 decidido»).
insert into public.m4_espaco_tipos (slug, nome, prefixo, forma, aceita_pne, kit, kit_pne, escolha, variantes, areas, ordem) values
  ('banho', 'Cabine de banho (box)', 'Cabine de banho', 'kit', true,
   '[{"item":"Registro","categoria":"predial/loucas-e-metais"},{"item":"Ralo","categoria":"predial/loucas-e-metais"},{"item":"Porta ou cortina","categoria":"predial"}]',
   '[{"item":"Banco articulado","categoria":"predial"},{"item":"Barras de apoio","categoria":"predial/loucas-e-metais"}]',
   '{"chave":"aquecimento","rotulo":"Aquecimento","da_area":true,"opcoes":[{"nome":"eletrico","peca":"Chuveiro elétrico","categoria":"predial/loucas-e-metais"},{"nome":"central_gas","peca":"Chuveiro (ducha)","categoria":"predial/loucas-e-metais"},{"nome":"central_solar","peca":"Chuveiro (ducha)","categoria":"predial/loucas-e-metais"},{"nome":"solar_apoio_gas","peca":"Chuveiro (ducha)","categoria":"predial/loucas-e-metais"},{"nome":"bomba_calor","peca":"Chuveiro (ducha)","categoria":"predial/loucas-e-metais"}]}',
   '{}', '{vestiario_feminino,vestiario_masculino,vestiario_pne}', 10),
  ('sanitaria', 'Cabine sanitária', 'Cabine sanitária', 'kit', true,
   '[{"item":"Vaso sanitário","categoria":"predial/loucas-e-metais"},{"item":"Assento","categoria":"predial/loucas-e-metais"},{"item":"Porta","categoria":"predial"},{"item":"Fechadura","categoria":"predial"},{"item":"Papeleira","categoria":"utensilios"},{"item":"Lixeira","categoria":"utensilios"}]',
   '[{"item":"Barras de apoio","categoria":"predial/loucas-e-metais"}]',
   '{"chave":"descarga","rotulo":"Descarga","opcoes":[{"nome":"Caixa acoplada (no vaso)","peca":null},{"nome":"Válvula de parede","peca":"Válvula de descarga","categoria":"predial/loucas-e-metais"},{"nome":"Caixa externa","peca":"Caixa de descarga","categoria":"predial/loucas-e-metais"},{"nome":"Sensor automático","peca":"Válvula de descarga com sensor","categoria":"predial/loucas-e-metais"}]}',
   '{}', '{vestiario_feminino,vestiario_masculino,vestiario_pne,banheiro_feminino,banheiro_masculino,banheiro_misto,banheiro_pne}', 20),
  ('mictorio', 'Mictório', 'Mictório', 'kit', false,
   '[{"item":"Mictório","categoria":"predial/loucas-e-metais"}]', '[]',
   '{"chave":"acionamento","rotulo":"Acionamento","opcoes":[{"nome":"Válvula manual","peca":"Válvula","categoria":"predial/loucas-e-metais"},{"nome":"Sensor automático","peca":"Válvula com sensor","categoria":"predial/loucas-e-metais"},{"nome":"Sem água (seco)","peca":null}]}',
   '{Baia aberta,Cabine fechada}', '{vestiario_masculino,vestiario_pne,banheiro_masculino,banheiro_misto,banheiro_pne}', 30),
  ('bancada', 'Bancada de lavatório', 'Bancada', 'bancada', true,
   '[]', '[{"item":"Barra de apoio","categoria":"predial/loucas-e-metais"}]', null,
   '{}', '{vestiario_feminino,vestiario_masculino,vestiario_pne,banheiro_feminino,banheiro_masculino,banheiro_misto,banheiro_pne}', 40),
  ('armarios', 'Bloco de armários', 'Bloco de armários', 'armarios', false,
   '[]', '[]', null,
   '{}', '{vestiario_feminino,vestiario_masculino,vestiario_pne}', 50);
