-- 0133 — Catálogo GluteBuilder no M4 Care (29/11/2026).
-- Pedido do Gustavo (29/11): «quero tudo da glute builder» + «sissy roller entra também».
-- Fonte: glute-builder.com (Shopify, lido pelo Chrome em 29/11: products.json + ficha «Specifications» de cada página).
-- A marca é distribuída pela Precor; o 3D vem da biblioteca Precor do ECDESIGN5 (16 .glb em
-- ~/Downloads/ecdesign-precor/glb/Glutebuilder, já com o winding corrigido), conferidos por render contra a foto do site.
-- 21 máquinas: 8 selectorized, 10 plate loaded, 3 acessórios (Box Pro, Bench, Sissy Squat Roller).
-- Fora: anilhas, pads, elásticos, boné e camisetas (não são equipamento).
-- Sem 3D (4 + sissy roller): Selectorized Deadlift/Bulgarian Squat Pro, Selectorized Dual 45 Hip Extension, Box Pro,
-- Bench e Bulgarian Sissy Squat Roller — ficam sem modelo, nunca com o de outra marca.
-- Medida: a do site (C × L × A). Onde o site claramente repete a ficha de outro aparelho ou troca os eixos, a nota diz.
-- Foto: a oficial do site, gravada em /care/fotos/glb-*.webp (fundo branco, ≤ 677 px, q82); endereço original em
-- photo_url_origem. Prefixo glb- porque gb- já é de quatro produtos da Hammer Strength.
-- 3D: /care/modelos-3d/glb-*.glb (glTF-Transform 4.5.1: center --pivot below; optimize meshopt, WebP 1024).
-- id = md5('glb:'||chave)::uuid. Logo: linha nova em marcas_logos (arquivos /marcas/glutebuilder-*.png).
-- Reversível: delete from public.care_product_muscle_groups where product_id in (select id from public.care_products
--               where brand_id in (select id from public.care_brands where name='GluteBuilder'));
--             delete from public.care_products where brand_id in (select id from public.care_brands where name='GluteBuilder');
--             delete from public.care_models where brand_id in (select id from public.care_brands where name='GluteBuilder');
--             delete from public.care_brands where name='GluteBuilder';
--             delete from public.marcas_logos where chave='glutebuilder';

insert into public.care_brands (name, sector, default_selection_system_id) values
  ('GluteBuilder', 'musculacao', '9a0a1f0c-72a1-4e98-83e5-049277297b4b'),
  ('GluteBuilder', 'peso_livre', null)
on conflict (sector, name) do nothing;

insert into public.care_models (brand_id, name)
select b.id, v.mo from (values
  ('musculacao', 'Selectorized'),
  ('musculacao', 'Plate Loaded'),
  ('peso_livre', 'Acessórios')
) as v(setor, mo) join public.care_brands b on b.name = 'GluteBuilder' and b.sector = v.setor::public.care_sector
on conflict (brand_id, name) do nothing;

with v(k, cod, nome, rot, ing, sec, mo, carga, l, w, h, g3, handle, foto, nt, gr) as (values
-- Selectorized (bateria, pino seletor)
('shte','GSL612','Elevação Pélvica Elite','E.Pélvica Elite','Selectorized Hip Thrust Elite','m','Selectorized','bateria',193,160,145,true,'selectorized-hip-thrust-elite','Design_sem_nome_33.png',
 'Bateria padrão: 107 kg; bateria pesada: 175 kg. Carga máxima: 175 kg. 3D: 194 × 144 × 147 cm.','Glúteos,Pernas'),
('skgi','GSL0363','Glúteo Ajoelhado',null,'Selectorized Kneeling Glute Isolator','m','Selectorized','bateria',165,150,142,true,'selectorized-kneeling-glute-isolator','Design_sem_nome_36.png',
 'Bateria padrão: 100 kg. Carga máxima: 100 kg. 3D: 140 × 134 × 145 cm (o site repete a medida da versão plate loaded).','Glúteos'),
('spkb','GSL0617','Glúteo Pêndulo',null,'Selectorized Pendulum Kick Back','m','Selectorized','bateria',132,124,145,true,'selectorized-pendulum-kick-back','Designsemnome_37.png',
 'Bateria padrão: 107 kg; bateria pesada: 122 kg. Carga máxima: 122 kg. 3D: 132 × 127 × 147 cm.','Glúteos,Posteriores de coxa'),
('s3dab','GSL622','Abdutora 3D Pro',null,'Selectorized 3D Multi Abductor Pro','m','Selectorized','bateria',177,74,145,true,'selectorized-3d-multi-abductor-pro','2_a8036798-0e33-4739-be5f-086768058ecf.png',
 'Bateria padrão: 107 kg; bateria pesada: 122 kg. Carga máxima: 122 kg. Medida pelo 3D: o site traz 132 × 124 × 145 cm, a mesma ficha da Selectorized Pendulum Kick Back.','Glúteos,Adutores/Abdutores'),
('sd45he','SD45HE','Extensão de Quadril 45° Dupla','Ext. Quadril 45°','Selectorized Dual 45 Hip Extension','m','Selectorized','bateria',193,160,145,false,'selectorized-dual-45-hip-extension','Design_sem_nome_34.png',
 'Bateria padrão: 107 kg. Carga máxima: 175 kg. ⚠️ O site repete a ficha da Selectorized Hip Thrust Elite (193 × 160 × 145 cm): confirmar a medida com a Precor. Sem modelo 3D na biblioteca.','Glúteos,Posteriores de coxa,Lombar'),
('sdbs','SDBS','Terra / Agachamento Búlgaro Pro','Terra / Búlgaro Pro','Selectorized Deadlift / Bulgarian Squat Pro','m','Selectorized','bateria',218,135,145,false,'selectorized-deadlift-bulgarian-squat-pro-1','SDBS_Render_01.jpg',
 'Peso do equipamento: 350 kg. Peso máximo do usuário: 150 kg. Carga máxima: 127 kg; carga inicial: 11 kg. Sem modelo 3D na biblioteca.','Glúteos,Posteriores de coxa,Pernas,Quadríceps'),
-- Plate loaded (anilheiro)
('hte','HTE','Elevação Pélvica Elite','E.Pélvica Elite','Hip Thrust Elite','m','Plate Loaded','anilheiro',196,170,130,true,'hip-thrust-elite','HTE_MAIN.jpg',
 'Peso do equipamento: 249 kg. Carga máxima: 300 kg; carga inicial: 30 kg. 3D: 188 × 181 × 130 cm.','Glúteos,Pernas'),
('kgi','KGI','Glúteo Ajoelhado',null,'Kneeling Glute Isolator','m','Plate Loaded','anilheiro',165,150,142,true,'kneeling-glute-isolator','KGI_MAIN.jpg',
 'Peso do equipamento: 220 kg. Carga máxima: 100 kg; carga inicial: 7 kg. 3D: 166 × 137 × 147 cm.','Glúteos'),
('pkb','PKB','Glúteo Pêndulo',null,'Pendulum Kick Back','m','Plate Loaded','anilheiro',173,152,140,true,'pendulum-kick-back','PKB_MAIN.jpg',
 'Peso do equipamento: 160 kg. Carga máxima: 100 kg; carga inicial: 4,4 kg. 3D: 177 × 139 × 140 cm.','Glúteos,Posteriores de coxa'),
('3dab','3DAB','Abdutora 3D',null,'3D Multi Abductor','m','Plate Loaded','anilheiro',183,153,147,true,'3d-multi-abductor','3DAB_MAIN.jpg',
 'Peso do equipamento: 150 kg. Carga máxima: 200 kg; carga inicial: 5 kg. 3D: 189 × 83 × 145 cm (mais estreito que a ficha do site).','Glúteos,Adutores/Abdutores'),
('d45he','D45HE','Extensão de Quadril 45° Dupla','Ext. Quadril 45°','Dual 45 Hip Extension','m','Plate Loaded','anilheiro',155,142,125,true,'dual-45-hip-extension','D45HE_MAIN.jpg',
 'Peso do equipamento: 190 kg. Carga máxima: 100 kg; carga inicial: 11 kg. 3D: 188 × 132 × 127 cm (mais comprido que a ficha do site).','Glúteos,Posteriores de coxa,Lombar'),
('dle','DLE','Terra / Agachamento Búlgaro Pro','Terra / Búlgaro Pro','Deadlift / Bulgarian Squat Pro','m','Plate Loaded','anilheiro',170,188,74,true,'deadlift-elite','Design_sem_nome_19.png',
 'Antes chamado Deadlift Elite (a página do site ainda é /deadlift-elite). Peso do equipamento: 210 kg. Carga máxima: 400 kg; carga inicial: 14 kg. 3D: 188 × 166 × 74 cm.','Glúteos,Posteriores de coxa,Pernas,Quadríceps'),
('ghs','GPL0613','Hack Squat Glúteo',null,'Glute Hack Squat','m','Plate Loaded','anilheiro',257,135,137,true,'glute-hack-squat','GHS.2050.png',
 'Carga máxima: 599 kg; carga inicial: 43 kg. 3D: 255 × 136 × 141 cm.','Pernas,Quadríceps,Glúteos'),
('gps','GPL0609','Agachamento Pêndulo Pro','Agach. Pêndulo Pro','Pendulum Squat Pro','m','Plate Loaded','anilheiro',249,165,175,true,'pendulum-squat-pro','GPS.1871.png',
 'Carga máxima: 363 kg (o site escreve «80 lb (363 kg)»; vale o kg). Carga inicial: 17 kg. 3D: 248 × 164 × 173 cm.','Pernas,Quadríceps,Glúteos'),
('gl','GPL0625','Avanço Glúteo',null,'Glute Lunge','m','Plate Loaded','anilheiro',213,150,114,true,'glute-lunge','Untitled-3_99f06bd1-7e61-49d3-81e6-7802be5fc2b0.jpg',
 'Peso máximo do usuário: 159 kg. Carga máxima: 300 kg; carga inicial: 9 kg. 3D: 213 × 149 × 114 cm.','Pernas,Glúteos,Quadríceps'),
('gp','GPL0604','Press de Glúteo',null,'Glute Press','m','Plate Loaded','anilheiro',231,140,147,true,'glute-press','GPRESSMAIN.jpg',
 'Medida pelas polegadas do site (91 × 55 × 58 in); os centímetros do site vêm com os eixos trocados (141 × 231). Carga máxima: 300 kg; carga inicial: 18 kg. ⚠️ 3D menor: 200 × 141 × 124 cm (pode ser versão anterior).','Pernas,Glúteos'),
('gs','GPL0627','Agachamento Glúteo',null,'Glute Squat','m','Plate Loaded','anilheiro',220,132,163,true,'glute-squat','GLUTESQUATMAIN.jpg',
 'Carga máxima: 300 kg; carga inicial: 18 kg. 3D: 220 × 142 × 163 cm.','Pernas,Quadríceps,Glúteos'),
('bssu','GPL0585','Agachamento com Cinturão / Step Up','Belt Squat / Step Up','Belt Squat / Step Up','m','Plate Loaded','anilheiro',198,106,146,true,'belt-squat-step-up','IMG_6744_1_ba7cfb79-93af-4182-ae05-0b1ed126ef46.png',
 'Carga máxima: 400 kg; carga inicial: 15 kg. 3D: 198 × 106 × 146 cm.','Pernas,Quadríceps,Glúteos'),
-- Acessórios (peso livre)
('box',null,'Caixa GluteBuilder Pro','Box Pro','GluteBuilder Box Pro','p','Acessórios',null,55,60,41,false,'glutebuilder-box-pro','1_0dffe817-ad5b-4943-ae63-321281d6bb3a.png',
 'Carga máxima: 150 kg. Sem modelo 3D na biblioteca.','Glúteos,Multi'),
('bench',null,'Banco GluteBuilder',null,'GluteBuilder Bench','p','Acessórios',null,150,155,38,false,'glutebuilder-bench','10000_491e8093-d278-4853-9787-386646406f36.png',
 'Carga máxima: 163 kg; guarda até 120 kg de anilhas. Sem modelo 3D na biblioteca.','Glúteos,Multi'),
('bssr',null,'Sissy Squat Búlgaro (Rolo)','Sissy Squat Búlgaro','Bulgarian Sissy Squat Roller','p','Acessórios',null,104,66,64,false,'bulgarian-sissy-squat-roller','Untitled-12.png',
 'O site não informa carga. Sem modelo 3D na biblioteca.','Pernas,Quadríceps,Glúteos')
), s(sec, setor) as (values ('m','musculacao'),('p','peso_livre'))
, ins as (
insert into public.care_products (id, name, label_name, secondary_name, sector, brand_id, model_id, photo_url, photo_url_origem,
  electric, load_type, notes, manufacturer_code, manufacturer_url, selection_system_id, is_conjugated,
  length_cm, width_cm, height_cm, tem_guias, estacoes, model_3d_url, model_3d_source, approved_at)
select md5('glb:'||v.k)::uuid, v.nome, v.rot, v.ing, s.setor::public.care_sector, b.id, m.id,
  '/care/fotos/glb-'||v.k||'.webp',
  'https://cdn.shopify.com/s/files/1/0613/7639/7550/files/'||v.foto,
  false, v.carga::public.care_load_type,
  v.nt||' Fonte: glute-builder.com (distribuição Precor), 29/11/2026.',
  v.cod, 'https://glute-builder.com/products/'||v.handle,
  case when v.carga = 'bateria' then b.default_selection_system_id end, false,
  v.l, v.w, v.h,
  case when v.carga = 'bateria' then true end, 1,
  case when v.g3 then '/care/modelos-3d/glb-'||v.k||'.glb' end,
  case when v.g3 then 'oficial' end, now()
from v join s using (sec)
join public.care_brands b on b.name = 'GluteBuilder' and b.sector = s.setor::public.care_sector
join public.care_models m on m.brand_id = b.id and m.name = v.mo
on conflict (id) do nothing returning id)
insert into public.care_product_muscle_groups (product_id, muscle_group_id)
select md5('glb:'||v.k)::uuid, g.id
from v cross join lateral unnest(string_to_array(v.gr, ',')) n
join public.care_muscle_groups g on g.name = n
where md5('glb:'||v.k)::uuid in (select id from ins)
on conflict do nothing;

insert into public.marcas_logos
  (chave, nome, claro_url, claro_aspecto, claro_gerado, escuro_url, escuro_aspecto, escuro_gerado, otico, sem_silhueta, fonte)
values
  ('glutebuilder', 'GluteBuilder', '/marcas/glutebuilder-claro.png', 9.677, false, '/marcas/glutebuilder-escuro.png', 9.677, true, 1, false,
   'glute-builder.com — logo do cabeçalho (logo-600x62.png, coral + grafite); escuro gerado: grafite → branco, 29/11/2026')
on conflict (chave) do nothing;
