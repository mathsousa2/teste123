-- Modelo 3D para os 4 produtos Cybex do Care (20/10/2026), da biblioteca Cybex do ECDESIGN5 (310 .ecdv convertidos pelo
-- ecdv2glb.py). Os produtos não têm código no cadastro: casados pela linha + nome e conferidos por render.
--   VR1 Abdutora e Adutora          = 13180 VR1 Hip Ab Ad            3D 157 ×  72 × 157 — cadastro 157 × 157
--   Prestige Puxador Alto           = 21020 Pulldown (Prestige VRS)  3D 124 × 166 × 190 — cadastro 140 × 140
--                                     (o cadastro diz "Prestige Strength (Total Access)"; o ECDESIGN só tem a VRS)
--   Prestige VRS Abdominal          = 21090 Abdominal                3D 101 × 131 × 148 — cadastro 150 × 102
--   Prestige VRS Tríceps Mergulho   = 21180 Triceps Press            3D 125 × 145 × 148 — cadastro 136 × 125
-- Comprimidos com glTF-Transform 4.5.1 (center --pivot below; optimize meshopt, WebP 1024).
-- Altura = a do 3D, em cm, só onde vazia; não mexe em comprimento/largura.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url like '/care/modelos-3d/cx-%';
with v(id, url, altura) as (values
  ('5439ddc0-0996-47c0-8951-dac4f8f09b40', '/care/modelos-3d/cx-vr1-hip-ab-ad-13180.glb', 157),
  ('0d3e1659-9253-40d0-88ac-0813837f917f', '/care/modelos-3d/cx-prestige-vrs-pulldown-21020.glb', 190),
  ('f8c5a121-8300-4c86-918f-de3b09d54418', '/care/modelos-3d/cx-prestige-vrs-abdominal-21090.glb', 148),
  ('2e544734-1716-4b85-b832-64de3589d16a', '/care/modelos-3d/cx-prestige-vrs-triceps-press-21180.glb', 148)
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
