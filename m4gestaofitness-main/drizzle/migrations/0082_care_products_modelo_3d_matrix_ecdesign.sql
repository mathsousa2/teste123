-- Modelo 3D para os 3 produtos Matrix do Care (20/10/2026), da biblioteca Matrix Fitness do ECDESIGN5
-- (Assortments/Matrix Fitness, 859 .ecdv convertidos pelo ecdv2glb.py). Casados pelo código exato e conferidos por render.
--   MG-A678 Breaker Olympic Flat Bench     3D 220 × 182 × 130 — cadastro 173 × 168 (o 3D inclui a barra)
--   MG-A679 Breaker Olympic Incline Bench  3D 220 × 192 × 160 — cadastro 170 × 168 (idem)
--   MG-A680 Breaker Olympic Decline Bench  3D 220 × 218 × 130 — cadastro 170 × 168 (idem)
-- Comprimidos com glTF-Transform 4.5.1 (center --pivot below; optimize meshopt, WebP 1024).
-- Altura = a do 3D, em cm, só onde vazia; não mexe em comprimento/largura.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url like '/care/modelos-3d/mx-mg-a6%';
with v(id, url, altura) as (values
  ('307a7504-66e5-4463-8ade-1a954231630b', '/care/modelos-3d/mx-mg-a678.glb', 130),  -- MG-A678
  ('c7949f02-22fc-4df1-84e5-166d9b2dbc36', '/care/modelos-3d/mx-mg-a679.glb', 160),  -- MG-A679
  ('0a28161f-eec1-4ed8-bfa3-ce916a27a886', '/care/modelos-3d/mx-mg-a680.glb', 130)   -- MG-A680
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
