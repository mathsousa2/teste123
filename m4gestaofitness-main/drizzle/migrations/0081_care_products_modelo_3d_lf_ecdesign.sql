-- Modelo 3D para 2 dos 8 produtos Life Fitness/Hammer que estavam sem 3D (20/10/2026), da biblioteca Life Fitness
-- do ECDESIGN5 (Assortments/Life Fitness - Commercial, 1.717 .ecdv convertidos pelo ecdv2glb.py). Conferidos por render.
--   FW-DB  = hammer_decline_abominal bench_fwdb (HD Elite Racks)  3D 62 × 170 × 88  — cadastro 160 × 61
--   SS-HAB = insignia_abdominal_ss_ab (Insignia, descontinuados)   3D 81 × 160 × 148 — cadastro 159 × 126
--            ⚠ no ECDESIGN o nome do arquivo está trocado com o SS-AB; o render e o nome do banco (Hip Abduction SSHAB)
--            confirmam que é a Hip Abduction.
-- Continuam sem 3D: HDU-HRACK/2/3, HDU-PDS, HDU-PTS (HD Perimeter não está no ECDESIGN) e O-BWS (o SOBWS do ECDESIGN é o
-- LBR-OW da Life Fitness, 173 cm com dois suportes).
-- Comprimidos com glTF-Transform 4.5.1 (center --pivot below; optimize meshopt, WebP 1024).
-- Altura = a do 3D, em cm, só onde vazia; não mexe em comprimento/largura.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url in ('/care/modelos-3d/fw-db.glb', '/care/modelos-3d/ss-hab.glb');
with v(id, url, altura) as (values
  ('f74f3de7-3ad4-4c28-9d3b-fce99e7f040b', '/care/modelos-3d/fw-db.glb', 88),    -- FW-DB
  ('33c86a68-d122-44a7-9337-9d19a2783298', '/care/modelos-3d/ss-hab.glb', 148)   -- SS-HAB
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
