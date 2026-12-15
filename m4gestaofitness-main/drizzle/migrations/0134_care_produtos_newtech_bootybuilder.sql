-- 0134 — Catálogos Newtech e BootyBuilder no M4 Care (29/11/2026).
-- Pedido do Gustavo (29/11): cadastrar as marcas do catálogo 3D baixado do ECDESIGN; ficaram só Newtech e BootyBuilder
-- («precor nao precisa», «core health ja temos», «arsenal tambem nao precisa», «Gym 80 nao precisa colocar. nem atlantis»).
-- Newtech = Newtech Wellness (Coreia do Sul), newtechworldwide.com (Shopify, products.json + coleções).
-- BootyBuilder = bootybuilder.com (WooCommerce Store API). O site não publica SKU: código = nome do produto em maiúsculas.
-- Escopo: musculação e peso livre; sem cardio (a Newtech não vende; a BootyBuilder também não). Fora: acessórios
-- pequenos, anilhas/halteres, e o Rolling Bumper Storage (sem medida no site).
-- Medida: a do site (C × L × A). Medida que o site claramente copia de outro aparelho ficou em branco, com nota.
-- Foto: a oficial do site, em /care/fotos/<nw|bb>-*.webp (≤ 677 px, q82); endereço original em photo_url_origem.
-- 3D: biblioteca do ECDESIGN5 (.ecdv → GLB, winding corrigido), só quando código ou medida conferem com a ficha;
-- quando a forma bate mas a medida não, fica SEM 3D (nota no produto). glTF-Transform 4.5.1: center --pivot below;
-- optimize meshopt + WebP 1024. Prefixos: nw- (nt- já é Nautilus) e bb-.
-- Partes: 0134 (marcas, linhas, logos e produtos 1/3), 0135 (2/3), 0136 (3/3) — partido porque o apply_migration
-- não aguenta o arquivo inteiro (~100 KB). Endereços de foto e de página guardam só o fim; o começo vem da marca.
-- id = md5('nwbb:'||chave)::uuid. Logos: linhas novas em marcas_logos (/marcas/{newtech,bootybuilder}-{claro,escuro}.png).
--             delete from public.marcas_logos where chave in ('newtech','bootybuilder'); (reversão dos logos)
-- Reversível: delete from public.care_product_muscle_groups where product_id in (select id from public.care_products
--               where brand_id in (select id from public.care_brands where name in ('Newtech','BootyBuilder')));
--             delete from public.care_products where brand_id in (select id from public.care_brands where name in ('Newtech','BootyBuilder'));
--             delete from public.care_models where brand_id in (select id from public.care_brands where name in ('Newtech','BootyBuilder'));
--             delete from public.care_brands where name in ('Newtech','BootyBuilder');

insert into public.care_brands (name, sector, default_selection_system_id) values
  ('Newtech', 'musculacao', '9a0a1f0c-72a1-4e98-83e5-049277297b4b'),
  ('Newtech', 'peso_livre', null),
  ('BootyBuilder', 'musculacao', '9a0a1f0c-72a1-4e98-83e5-049277297b4b'),
  ('BootyBuilder', 'peso_livre', null)
on conflict (sector, name) do nothing;

insert into public.care_models (brand_id, name)
select b.id, v.mo from (values
  ('BootyBuilder', 'musculacao', 'Plate Loaded'),
  ('BootyBuilder', 'musculacao', 'Selectorized'),
  ('BootyBuilder', 'peso_livre', 'Plate Loaded'),
  ('BootyBuilder', 'peso_livre', 'Training Equipment'),
  ('Newtech', 'musculacao', 'Cable Stations'),
  ('Newtech', 'musculacao', 'Glute Burner'),
  ('Newtech', 'musculacao', 'M-Torture'),
  ('Newtech', 'musculacao', 'OnHim'),
  ('Newtech', 'musculacao', 'Plate Loaded'),
  ('Newtech', 'peso_livre', 'Benches'),
  ('Newtech', 'peso_livre', 'Functional'),
  ('Newtech', 'peso_livre', 'Olympic Benches'),
  ('Newtech', 'peso_livre', 'Racks'),
  ('Newtech', 'peso_livre', 'Smith & Squat Racks')
) as v(marca, setor, mo) join public.care_brands b on b.name = v.marca and b.sector = v.setor::public.care_sector
on conflict (brand_id, name) do nothing;

insert into public.marcas_logos
  (chave, nome, claro_url, claro_aspecto, claro_gerado, escuro_url, escuro_aspecto, escuro_gerado, otico, sem_silhueta, fonte)
values
  ('newtech', 'Newtech', '/marcas/newtech-claro.png', 4.277, false, '/marcas/newtech-escuro.png', 4.277, true, 1, false,
   'newtechworldwide.com — logo do cabeçalho (logo-svg.svg, laranja + grafite); escuro gerado: grafite → branco, 29/11/2026'),
  ('bootybuilder', 'BootyBuilder', '/marcas/bootybuilder-claro.png', 5.882, false, '/marcas/bootybuilder-escuro.png', 5.825, false, 1, false,
   'bootybuilder.com — logo do cabeçalho: claro = bb-white-bg.svg, escuro = logo-dark-bg.png (oficial), 29/11/2026')
on conflict (chave) do nothing;

-- Produtos 1/3
with mk(mc, marca, po, pu, site, fixo) as (values
  ('n', 'Newtech', 'https://cdn.shopify.com/s/files/1/0625/6171/4264/files/', 'https://newtechworldwide.com/products/', 'newtechworldwide.com', 'Peso do aparelho: site não informa.'),
  ('b', 'BootyBuilder', 'https://bootybuilder.com/wp-content/uploads/', 'https://bootybuilder.com/product/', 'bootybuilder.com', null)),
s(sec, setor) as (values ('m','musculacao'), ('p','peso_livre')),
v(k, mc, cod, nome, ing, sec, mo, carga, l, w, h, tf, o, g3, u, est, conj, nt, gr) as (values
('nw-t-p-hs-f', 'n', 'NT-T-(P)-HS-(F)', 'Hack Squat Premium (plataforma fixa)', 'Torture Hack Squat Premium Fixed (Thomson)', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-hack-press-premium-fixed-thomson-1_9fbfadab-c415-4a5e-ae2d-43367c8c0039.png', true, 'torture-hack-squat-premium-fixed-thomson', 1, false, 'Site sem medidas. 3D (ECDESIGN T(P)-HS-F): 165 × 248 × 148 cm (x × z × altura)', 'Pernas,Quadríceps,Glúteos'),
('nw-t-sps2', 'n', 'NT-T-SPS2', 'Desenvolvimento de Ombro 2', 'Torture Shoulder Press 2', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-shoulder-press-2-1_12b7f440-eea4-49ab-99ae-97f15602e16a.png', true, 'torture-shoulder-press-2', 1, false, 'Site sem medidas. 3D (ECDESIGN T(2)-SPS): 175 × 217 × 148 cm (x × z × altura)', 'Ombros,Tríceps'),
('nw-t-lr-2', 'n', 'NT-T-LR-2', 'Remada Baixa 2', 'Torture Low Row 2', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newetech-m-torture-low-row-2-2_10ed8980-d61e-4934-b0f7-42e63acaf420.png', true, 'torture-low-row-2', 1, false, 'Site sem medidas. 3D (ECDESIGN T-LR2): 154 × 149 × 145 cm (x × z × altura)', 'Costas'),
('nw-oh-scb', 'n', 'NT-OH-SCB', 'Voador Peitoral Sentado', 'OnHim Seated Chest Fly', 'm', 'OnHim', 'bateria', null, null, null, true, 'newtech-onhim-seated-chest-fly-2_5b9ee7b3-bc9d-4f03-a8ab-1d187f3bfba3.png', true, 'onhim-seated-chest-fly-new', 1, false, 'Site sem medidas. 3D (ECDESIGN OH-SCB): 100 × 162 × 163 cm (x × z × altura)', 'Peito'),
('nw-t-omr', 'n', 'NT-T-OMR', 'Remada com Rotação (Twist Row)', 'Torture Twist Row', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-twist-row-2_f31773bb-1cfb-418b-9e1e-ab6728a1a30d.png', false, 'torture-twist-row', 1, false, 'Site sem medidas. Sem modelo 3D na biblioteca', 'Costas'),
('nw-oh-rfaddabd-h', 'n', 'NT-OH-RFADDABD H', 'Abdutora e Adutora Ajoelhada', 'Glute Burner Kneeling Hip Adduction/Abduction Combo', 'm', 'Glute Burner', 'bateria', null, null, null, false, null, false, 'glute-burner-kneeling-hip-adduction-abduction-combo', 1, true, 'Site sem medidas. Site sem foto. Sem modelo 3D na biblioteca', 'Adutores/Abdutores,Glúteos'),
('nw-oh-rhr', 'n', 'NT-OH-RHR', 'Cadeira Romana de Quadril', 'Glute Burner Hip Roman Chair', 'm', 'Glute Burner', 'bateria', null, null, null, false, null, false, 'glute-burner-hip-roman-chair', 1, false, 'Site sem medidas. Site sem foto. Sem modelo 3D na biblioteca', 'Glúteos,Lombar'),
('nw-oh-ssp', 'n', 'NT-OH-SSP', 'Leg Press Horizontal Super', 'OnHim Super Leg Press (Thomson)', 'm', 'OnHim', 'bateria', null, null, null, true, 'newtech-onhim-super-leg-press-thomson-1.png', true, 'onhim-super-leg-press-new', 1, false, 'Site sem medidas. 3D (ECDESIGN OH-SSP): 140 × 207 × 213 cm (x × z × altura)', 'Pernas,Quadríceps,Glúteos'),
('nw-t-crs', 'n', 'NT-T-CRS', 'Panturrilha Sentado', 'Torture Seated Calf Raise', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-seated-calf-raise-1_56a52497-1d5f-4fbb-adc7-4e8e46dc6541.png', true, 'torture-seated-calf-raise', 1, false, 'Site sem medidas. 3D (ECDESIGN T-CRS): 126 × 185 × 140 cm (x × z × altura)', 'Pernas,Panturrilha'),
('nw-t-mttr', 'n', 'NT-T-MTTR', 'Remada Cavalinho Linear', 'Torture Linear T-Bar Row', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-linear-t-bar-row-1_fc1ccfc0-65ae-48ac-818a-a746f909ff30.png', true, 'torture-linear-t-bar-row', 1, false, 'Site sem medidas. 3D (ECDESIGN T-MTTR): 104 × 202 × 134 cm (x × z × altura)', 'Costas'),
('nw-t-wcp2', 'n', 'NT-T-WCP2', 'Supino Aberto 2', 'Torture Wide Chest Press 2', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-wide-chest-press-2-1_d3b735e3-e9e3-4328-addb-bbdaf88fe110.png', true, 'torture-wide-chest-press-2', 1, false, 'Site sem medidas. 3D (ECDESIGN T(2)-WCP): 156 × 193 × 190 cm (x × z × altura)', 'Peito,Tríceps'),
('nw-t-icp2', 'n', 'NT-T-ICP2', 'Supino Inclinado 2', 'Torture Incline Chest Press 2', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-incline-chest-press-2-1_25b5f217-c065-4ee9-b6bc-7290cd9943f0.png', true, 'torture-incline-chest-press-2', 1, false, 'Site sem medidas. 3D (ECDESIGN T(2)-ICP): 177 × 222 × 146 cm (x × z × altura)', 'Peito,Ombros,Tríceps'),
('nw-t-sdcp2', 'n', 'NT-T-SDCP2', 'Supino Reto e Declinado 2', 'Torture Chest & Decline Combo 2', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-chest-and-decline-combo-2-1_6cdab0b2-73c1-4054-b6f6-c1e58fca5792.png', true, 'torture-chest-decline-combo-2', 1, true, 'Site sem medidas. 3D (ECDESIGN T(2)-SDCP): 163 × 186 × 168 cm (x × z × altura)', 'Peito,Tríceps'),
('nw-ap-lpd-r', 'n', 'NT-AP-LPD-(R)', 'Puxador Alto Advance Pro', 'OnHim Advance Pro Lat Pulldown', 'm', 'OnHim', 'bateria', null, null, null, true, 'newtech-onhim-advance-pro-lat-pulldown-1.png', true, 'advance-pro-lat-pulldown', 1, false, 'Site sem medidas. 3D (ECDESIGN AP-LPD): 125 × 163 × 243 cm (x × z × altura)', 'Costas,Bíceps'),
('nw-oh-slc', 'n', 'NT-OH-SLC', 'Cadeira Flexora', 'OnHim Seated Leg Curl', 'm', 'OnHim', 'bateria', 160, 120, 161, true, 'newtech-onhim-seated-leg-curl-1.png', true, 'onhim-seated-leg-curl-new', 1, false, 'Medidas do site: W1200 × L1600 × H1610 mm (comprimento = L, largura = W). 3D (ECDESIGN OH-SLC): 120 × 157 × 163 cm (x × z × altura)', 'Pernas,Posteriores de coxa'),
('nw-oh-scr', 'n', 'NT-OH-SCR', 'Panturrilha em Pé', 'OnHim Standing Calf Raise', 'm', 'OnHim', 'bateria', 195, 78.5, 170, true, 'newtech-onhim-standing-calf-raise-1.png', true, 'onhim-standing-calf-raise-new', 1, false, 'Medidas do site: W785 × L1950 × H1700 mm (comprimento = L, largura = W). 3D (ECDESIGN OH-SCR): 78 × 191 × 166 cm (x × z × altura)', 'Pernas,Panturrilha'),
('nw-t-plp-p', 'n', 'NT-T-PLP (P)', 'Leg Press 45º Premium', 'Torture Power Leg Press Premium (Thomson)', 'm', 'M-Torture', 'anilheiro', 187, 119, 162, true, 'newtech-m-torture-power-leg-press-premium-thomson-1_6ddbc4d7-b73b-4b11-8ca7-3991bf3dedd7.png', true, 'toture-power-leg-press-premium-thomsonnew', 1, false, 'Medidas do site: W1190 × L1870 × H1620 mm (comprimento = L, largura = W). Há duas cópias T(P)-PLP no ECDESIGN (M-Torture e Premium Line); usada a da Premium Line (mesma pasta dos Hack Squat Premium). 3D (ECDESIGN T(P)-PLP): 164 × 246 × 135 cm (x × z × altura). Divergência site × 3D de 38%', 'Pernas,Quadríceps,Glúteos'),
('nw-t-htt-r', 'n', 'NT-T-HTT (R)', 'Elevação Pélvica (rotativa)', 'Torture Hip Thrust (Rotary)', 'm', 'M-Torture', 'anilheiro', 195.5, 162.5, 109, true, 'newtech-m-torture-hip-thrust-rotary-1_26af4292-f45f-4548-a099-578b6ee8e766.png', false, 'hip-thrust-1', 1, false, 'Medidas do site: W1625 × L1955 × H1090 mm (comprimento = L, largura = W). Sem modelo 3D na biblioteca', 'Glúteos,Posteriores de coxa'),
('nw-t-sr-r', 'n', 'NT-T-SR (R)', 'Remada em Pé e Sentada', 'Torture Standing & Seated Row Combo', 'm', 'M-Torture', 'anilheiro', 187.5, 138, 156.5, true, 'newtech-m-torture-standing-and-seated-row-combo-1.png', true, 'standing-seated-low-combo', 1, true, 'Medidas do site: W1380 × L1875 × H1565 mm (comprimento = L, largura = W). 3D (ECDESIGN T(R)-SR): 142 × 190 × 161 cm (x × z × altura)', 'Costas'),
('nw-c-tc6st', 'n', 'NT-C-TC6ST', 'Tri Cable 6 Estações', 'Tri Cable 6 Station', 'm', 'Cable Stations', 'bateria', 160, 583, 232, true, 'tricable_6_station_17fd0c6c-1ba5-4726-b5ae-58363f4e711b.jpg', true, 'tri-cable-6-station', 6, true, 'Medidas do site: W5830 × L1600 × H2320 mm (comprimento = L, largura = W). 3D (ECDESIGN C-TC6ST): 583 × 164 × 235 cm (x × z × altura)', 'Multi'),
('nw-f-abp', 'n', 'NT-F-ABP', 'Banco Regulável Pro', 'Adjustable Incline Bench Pro', 'p', 'Benches', null, 144, 65.5, 116.5, true, 'adjustable_incline_pro.jpg', true, 'adjust-incline-bench-pro-new', 1, false, 'Medidas do site: W655 × L1440 × H1165 mm (comprimento = L, largura = W). 3D (ECDESIGN F-ABP): 115 × 144 × 116 cm (x × z × altura). Divergência site × 3D de 75%', null),
('nw-oh-shr', 'n', 'NT-OH-SHR', 'Elevação de Quadril Ajoelhado', 'OnHim Kneeling Hip Raise', 'm', 'OnHim', 'bateria', 155.4, 114.5, 163.1, true, 'newtech-onhim-kneeling-hip-raise-1.png', true, 'onhim-kneeling-hip-raise', 1, false, 'Medidas do site: W1145 × L1554 × H1631 mm (comprimento = L, largura = W). 3D OH-KHR (Kneeling Hip Raise) × site NT-OH-SHR, medidas casam. 3D (ECDESIGN OH-KHR): 114 × 155 × 163 cm (x × z × altura)', 'Glúteos'),
('nw-oh-rh', 'n', 'NT-OH-RH', 'Hiperextensão Reversa', 'OnHim Reverse Hyper', 'm', 'OnHim', 'bateria', 129, 118.2, 163.1, true, 'newtech-onhim-reverse-hyper-1.png', true, 'onhim-reverse-hyper-new', 1, false, 'Medidas do site: W1182 × L1290 × H1631 mm (comprimento = L, largura = W). 3D (ECDESIGN OH-RH): 119 × 129 × 163 cm (x × z × altura)', 'Glúteos,Lombar,Posteriores de coxa'),
('nw-t-bsq', 'n', 'NT-T-BSQ', 'Belt Squat', 'Torture Belt Squat', 'm', 'M-Torture', 'anilheiro', 244.7, 172.1, 181.5, true, 'newtech-m-torture-belt-squat-1_2025a553-b0be-41b4-a7e1-045a74f5bee5.png', true, 'torture-belt-squat-new', 1, false, 'Medidas do site: W1721 × L2447 × H1815 mm (comprimento = L, largura = W). 3D (ECDESIGN T-BSQ): 172 × 245 × 182 cm (x × z × altura)', 'Pernas,Quadríceps,Glúteos'),
('nw-t-p-hs-m', 'n', 'NT-T-(P)-HS-(M)', 'Hack Squat Premium (plataforma móvel)', 'Torture Hack Squat Premium Moving (Thomson)', 'm', 'M-Torture', 'anilheiro', 235, 177, 156, true, 'newtech-m-torture-hack-squat-premium-moving-thomson-1_ac1d8b58-ff2c-46b1-8de8-6cb56c49a0f0.png', true, 'torture-hack-squat-premium-thomsonnew', 1, false, 'Medidas do site: W1770 × L2350 × H1560 mm (comprimento = L, largura = W). 3D (ECDESIGN T(P)-HS-M): 165 × 248 × 142 cm (x × z × altura). Divergência site × 3D de 9%', 'Pernas,Quadríceps,Glúteos'),
('nw-p-mlr', 'n', 'NT-P-MLR', 'Elevação Lateral Multi', 'Multi Lateral Raise', 'm', 'Plate Loaded', 'anilheiro', 180, 82, 122, true, 'multi_lateral_raise.jpg', true, 'multi-lateral-raise', 1, false, 'Medidas do site: W820 × L1800 × H1220 mm (comprimento = L, largura = W). 3D (ECDESIGN P-MLR): 82 × 180 × 122 cm (x × z × altura)', 'Ombros'),
('nw-oh-vr', 'n', 'NT-OH-VR', 'Polia Baixa Multi', 'OnHim Multi Low Cable', 'm', 'OnHim', 'bateria', 181.8, 110.6, 212.1, true, 'newtech-onhim-multi-low-cable-1.png', true, 'low-cable-new', 1, false, 'Medidas do site: W1106 × L1818 × H2121 mm (comprimento = L, largura = W). 3D (ECDESIGN OH-VR): 120 × 182 × 212 cm (x × z × altura). Divergência site × 3D de 8%', 'Costas,Multi'),
('nw-c-mp8st', 'n', 'NT-C-MP8ST', 'Multiestação Pro 8 Estações', 'Multi Gym Pro (8Station)', 'm', 'Cable Stations', 'bateria', 418, 705, 234, true, '136ed128be028.png', true, 'multi-gym-pro-8station', 6, true, 'Medidas do site: W7050 × L4180 × H2340 mm (comprimento = L, largura = W). Bateria (site): Each Station 100kg. 3D (ECDESIGN C-MP8ST): 661 × 388 × 235 cm (x × z × altura). Divergência site × 3D de 7%. Ficha do fabricante: 8 estações; o cadastro limita a 6', 'Multi'),
('nw-c-mp5st-p', 'n', 'NT-C-MP5ST-P', 'Multiestação Pro 5 Estações (P)', 'Multi Gym Pro (5Station-P)', 'm', 'Cable Stations', 'bateria', 388.3, 541.3, 234.6, true, '1f8e69433adc9.png', true, 'multi-gym-pro-5station-p', 5, true, 'Medidas do site: W5413 × L3883 × H2346 mm (comprimento = L, largura = W). Bateria (site): Each Station 100kg. 3D (ECDESIGN C-MP5ST-P): 541 × 389 × 235 cm (x × z × altura)', 'Multi'),
('nw-c-mp5st-c', 'n', 'NT-C-MP5ST-C', 'Multiestação Pro 5 Estações (C)', 'Multi Gym Pro (5Station-C)', 'm', 'Cable Stations', 'bateria', 345.8, 508.4, 234.5, true, 'c5e6d46a9f8d7.png', true, 'multi-gym-pro-5station-c', 5, true, 'Medidas do site: W5084 × L3458 × H2345 mm (comprimento = L, largura = W). Bateria (site): Each Station 100kg. 3D (ECDESIGN C-MP5ST-C): 508 × 346 × 235 cm (x × z × altura)', 'Multi'),
('nw-c-tc4st', 'n', 'NT-C-TC4ST', 'Tri Cable 4 Estações', 'Tri Cable (4Station)', 'm', 'Cable Stations', 'bateria', 160, 479, 235, true, '64989d078ebf2.png', true, 'tri-cable-4station', 4, true, 'Medidas do site: W4790 × L1600 × H2350 mm (comprimento = L, largura = W). Bateria (site): Each Side 100kg. 3D (ECDESIGN C-TC4ST): 486 × 162 × 235 cm (x × z × altura)', 'Multi'),
('nw-c-tc', 'n', 'NT-C-TC', 'Tri Cable', null, 'm', 'Cable Stations', 'bateria', 156, 220, 234, true, 'c432acad94e95.png', true, 'tri-cable', 1, false, 'Medidas do site: W2200 × L1560 × H2340 mm (comprimento = L, largura = W). Bateria (site): Each Side 100kg. 3D (ECDESIGN C-TC): 176 × 216 × 235 cm (x × z × altura). Divergência site × 3D de 13%', 'Multi'),
('nw-c-dp', 'n', 'NT-C-DP', 'Polia Dupla', 'Dual Pulley', 'm', 'Cable Stations', 'bateria', 97.5, 199.5, 230, true, '7681cddf0cd70.png', true, 'dual-pulley', 1, false, 'Medidas do site: W1995 × L975 × H2300 mm (comprimento = L, largura = W). Bateria (site): Both Side 125kg. 3D (ECDESIGN C-DP): 200 × 99 × 231 cm (x × z × altura)', 'Multi'),
('nw-c-dpp-2', 'n', 'NT-C-DPP-2', 'Polia Múltipla', 'Multi Pulley', 'm', 'Cable Stations', 'bateria', 137, 236, 220.5, true, 'WhatsApp_Image_2026-10-28_at_23.14.26.jpg', true, 'multi-pulley', 1, false, 'Medidas do site: W2360 × L1370 × H2205 mm (comprimento = L, largura = W). Bateria (site): Both Side 125kg. 3D (ECDESIGN C-DPP2): 248 × 123 × 222 cm (x × z × altura). Divergência site × 3D de 10%', 'Multi'),
('nw-c-cco', 'n', 'NT-C-CCO', 'Crossover', 'Cable Cross Over', 'm', 'Cable Stations', 'bateria', 98.5, 358, 233.5, true, '953ae0118884a.png', true, 'cable-cross-over', 1, false, 'Medidas do site: W3580 × L985 × H2335 mm (comprimento = L, largura = W). Bateria (site): Both Sides 100 kg. 3D (ECDESIGN C-CCO): 358 × 99 × 235 cm (x × z × altura)', 'Peito,Multi'),
('nw-t-r-scp', 'n', 'NT-T-(R)-SCP', 'Supino Sentado (rotativo)', 'Torture Seated Chest Press (Rotary)', 'm', 'M-Torture', 'anilheiro', 173, 163, 156, true, 'newtech-m-torture-seated-chest-press-rotary-1_44db6767-ef47-470b-ae0c-ee1995bd1dbe.png', false, 'seated-chest-press-2', 1, false, 'Medidas do site: W1630 × L1730 × H1560 mm (comprimento = L, largura = W). Sem modelo 3D na biblioteca', 'Peito,Tríceps'),
('nw-t-lr-2-r', 'n', 'NT-T-LR-2 (R)', 'Remada Baixa (rotativa)', 'Torture Low Row (Rotary)', 'm', 'M-Torture', 'anilheiro', 149.5, 154, 145, true, 'newtech-m-torture-low-row-rotary-1_cd307988-0d25-4b44-ba41-d2d6317240ce.png', false, 'low-row-2-r', 1, false, 'Medidas do site: W1540 × L1495 × H1450 mm (comprimento = L, largura = W). 3D T-LR: medidas casam com NT-T-LR-2 (R), mas o código não; T-LR2 (quase idêntico) ficou com NT-T-LR-2. 3D (ECDESIGN T-LR): 152 × 149 × 145 cm (x × z × altura). 3D da biblioteca não confere com a ficha do site: fica sem modelo', 'Costas'),
('nw-t-gh', 'n', 'NT-T-GH', 'Glúteo Máquina', 'Torture Glute Kick-Back', 'm', 'M-Torture', 'anilheiro', 157, 130, 173, true, 'newtech-m-torture-glute-kickback-1_43e2b406-2756-4ac1-822c-bcd64b292649.png', true, 'glute-kick-back-2', 1, false, 'Medidas do site: W1300 × L1570 × H1730 mm (comprimento = L, largura = W). 3D (ECDESIGN T-GH): 158 × 129 × 173 cm (x × z × altura)', 'Glúteos'),
('nw-t-le', 'n', 'NT-T-LE', 'Cadeira Extensora', 'Torture Leg Extension', 'm', 'M-Torture', 'anilheiro', 160, 143, 109, true, 'newtech-m-torture-leg-extension-1_7eb74cf0-1442-4c06-af09-e926508ff7d7.png', true, 'leg-extension-2', 1, false, 'Medidas do site: W1430 × L1600 × H1090 mm (comprimento = L, largura = W). 3D (ECDESIGN T-LE): 162 × 142 × 109 cm (x × z × altura)', 'Pernas,Quadríceps'),
('nw-t-htt', 'n', 'NT-T-HTT', 'Elevação Pélvica', 'Torture Hip Thrust', 'm', 'M-Torture', 'anilheiro', 185, 140, 105.5, true, 'newtech-m-torture-hip-thrust-1_f6accf56-9516-4809-ac34-e498443db290.png', true, 'hip-thrust', 1, false, 'Medidas do site: W1400 × L1850 × H1055 mm (comprimento = L, largura = W). 3D (ECDESIGN T-HTT): 148 × 182 × 125 cm (x × z × altura). Divergência site × 3D de 18%', 'Glúteos,Posteriores de coxa'),
('nw-t-lc', 'n', 'NT-T-LC', 'Mesa Flexora', 'Torture Leg Curl', 'm', 'M-Torture', 'anilheiro', 133, 179, 83, true, 'newtech-m-torture-leg-curl-1_a9a3a179-ad34-479d-9910-51401d8cfd23.png', true, 'leg-curl-2', 1, false, 'Medidas do site: W1790 × L1330 × H830 mm (comprimento = L, largura = W). 3D (ECDESIGN T-LC): 171 × 133 × 83 cm (x × z × altura)', 'Pernas,Posteriores de coxa'),
('nw-t-klc', 'n', 'NT-T-KLC', 'Flexora Ajoelhada', 'Torture Kneeling Leg Curl', 'm', 'M-Torture', 'anilheiro', 128, 134, 133, true, 'newtech-m-torture-kneeling-leg-curl-1_e9ae31f9-6bd5-444c-903a-73be6aef0bd7.png', true, 'kneeling-leg-curl', 1, false, 'Medidas do site: W1340 × L1280 × H1330 mm (comprimento = L, largura = W). 3D (ECDESIGN T-KLC): 137 × 130 × 122 cm (x × z × altura). Divergência site × 3D de 8%', 'Pernas,Posteriores de coxa'),
('nw-t-scr', 'n', 'NT-T-SCR', 'Agachamento e Panturrilha', 'Torture Squat & Calf Raise', 'm', 'M-Torture', 'anilheiro', 198.5, 119.5, 196, true, 'newtech-m-torture-squat-and-calf-raise-1_583cf4a4-9423-4d02-8b5e-a429ec9cdf5d.png', true, 'squat-calf-raise', 1, true, 'Medidas do site: W1195 × L1985 × H1960 mm (comprimento = L, largura = W). 3D (ECDESIGN T-SCR): 120 × 213 × 163 cm (x × z × altura). Divergência site × 3D de 17%', 'Pernas,Quadríceps,Glúteos,Panturrilha'),
('nw-t-ds', 'n', 'NT-T-DS', 'Agachamento Drop Squat', 'Torture Drop Squat', 'm', 'M-Torture', 'anilheiro', 175, 150, 177, true, 'newtech-m-torture-drop-squat-1_754ebb76-d047-45c2-973e-5f1ed33c7341.png', true, 'drop-squat', 1, false, 'Medidas do site: W1500 × L1750 × H1770 mm (comprimento = L, largura = W). 3D (ECDESIGN T-DS): 147 × 194 × 189 cm (x × z × altura). Divergência site × 3D de 11%', 'Pernas,Quadríceps,Glúteos'),
('nw-t-hp', 'n', 'NT-T-HP', 'Hack Press', 'Torture Hack Press (Thomson)', 'm', 'M-Torture', 'anilheiro', 115, 180.5, 101.5, true, 'newtech-m-torture-hack-press-1_24763081-7eb4-42fe-a7db-83d9749818e8.png', true, 'hack-press', 1, false, 'Medidas do site: W1805 × L1150 × H1015 mm (comprimento = L, largura = W). 3D (ECDESIGN T-HP): 148 × 194 × 111 cm (x × z × altura). Divergência site × 3D de 29%', 'Pernas,Quadríceps,Glúteos'),
('nw-t-ac', 'n', 'NT-T-AC', 'Rosca Bíceps Máquina', 'Torture Arm Curl', 'm', 'M-Torture', 'anilheiro', 128, 158.5, 117, true, 'newtech-m-torture-arm-curl-1_28dfb7a5-f447-422d-bd62-d901f639039a.png', true, 'arm-curl-2', 1, false, 'Medidas do site: W1585 × L1280 × H1170 mm (comprimento = L, largura = W). 3D (ECDESIGN T-AC): 123 × 160 × 123 cm (x × z × altura). Divergência site × 3D de 5%', 'Bíceps'),
('nw-t-ohe', 'n', 'NT-T-OHE', 'Tríceps Máquina (francês)', 'Torture Overhead Extension', 'm', 'M-Torture', 'anilheiro', 130, 135, 140, true, 'newtech-m-torture-overhead-extension-1_b17018e3-fc5d-45ca-901d-fdaebf59b699.png', true, 'over-head-extension', 1, false, 'Medidas do site: W1350 × L1300 × H1400 mm (comprimento = L, largura = W). 3D (ECDESIGN T-OHE): 130 × 135 × 146 cm (x × z × altura)', 'Tríceps'),
('nw-t-hs', 'n', 'NT-T-HS', 'Hack Squat', 'Torture Hack Squat (Thomson)', 'm', 'M-Torture', 'anilheiro', 229, 150, 149, true, 'newtech-m-torture-hack-squat-thomson-1_c7bdfa90-1dfd-49a0-999c-7ff39f621894.png', true, 'hack-squat', 1, false, 'Medidas do site: W1500 × L2290 × H1490 mm (comprimento = L, largura = W). 3D (ECDESIGN T-HS): 167 × 229 × 149 cm (x × z × altura). Divergência site × 3D de 11%', 'Pernas,Quadríceps,Glúteos'),
('nw-t-plp', 'n', 'NT-T-PLP', 'Leg Press 45º', 'Torture Power Leg Press (Thomson)', 'm', 'M-Torture', 'anilheiro', null, null, null, true, 'newtech-m-torture-power-leg-press-thomson-1_c1fc8158-cb52-4574-81ab-831eb63cad78.png', true, 'power-leg-press', 1, false, 'Medidas do site: W800 × L1020 × H940 mm (comprimento = L, largura = W). Site traz W800×L1020×H940 mm, idêntico ao NT-F-PCB-S (Banco Scott): erro de cópia no site; medidas deixadas null. 3D (ECDESIGN T-PLP): 152 × 218 × 130 cm (x × z × altura)', 'Pernas,Quadríceps,Glúteos')
),
ins as (
insert into public.care_products (id, name, label_name, secondary_name, sector, brand_id, model_id, photo_url, photo_url_origem,
  electric, load_type, notes, manufacturer_code, manufacturer_url, selection_system_id, is_conjugated,
  length_cm, width_cm, height_cm, tem_guias, estacoes, model_3d_url, model_3d_source, approved_at)
select md5('nwbb:'||v.k)::uuid, v.nome, null, v.ing, s.setor::public.care_sector, b.id, m.id,
  case when v.tf then '/care/fotos/'||v.k||'.webp' end,
  case when v.o is null then null when v.o like 'http%' then v.o else mk.po||v.o end,
  false, v.carga::public.care_load_type,
  v.nt||coalesce('. '||mk.fixo, '.')||' Fonte: '||mk.site||', 29/11/2026.',
  v.cod, case when v.u like 'http%' then v.u else mk.pu||v.u end,
  case when v.carga in ('bateria','bateria_anilheiro') then b.default_selection_system_id end, v.conj,
  v.l::numeric, v.w::numeric, v.h::numeric,
  case when v.carga in ('bateria','bateria_anilheiro') then true end, v.est,
  case when v.g3 then '/care/modelos-3d/'||v.k||'.glb' end, case when v.g3 then 'oficial' end, now()
from v join mk using (mc) join s using (sec)
join public.care_brands b on b.name = mk.marca and b.sector = s.setor::public.care_sector
join public.care_models m on m.brand_id = b.id and m.name = v.mo
on conflict (id) do nothing returning id)
insert into public.care_product_muscle_groups (product_id, muscle_group_id)
select md5('nwbb:'||v.k)::uuid, g.id
from v cross join lateral unnest(string_to_array(nullif(v.gr,''), ',')) n
join public.care_muscle_groups g on g.name = n
where md5('nwbb:'||v.k)::uuid in (select id from ins)
on conflict do nothing;
