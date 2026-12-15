-- Modelo 3D oficial da Nautilus (Core Health & Fitness) para 6 produtos do Care que estavam sem 3D (19/10/2026):
-- os GLBs do configurador oficial customization.corehandf.com/<código>.glb (só existem 9, um por linha; os 166
-- códigos foram testados). Ficaram de fora o HDHR (Half Rack + plataforma de 4 pés, 2,96 m — o Care só tem a
-- gaiola sozinha ou com a plataforma de 6 pés, 3,56 m) e os Aetherion 97600/97602 (não estão no Care).
-- Casados pelo código e conferidos pela foto do cadastro × render do 3D:
--   9NAS1307 = 9NA-S1307 Abdutora (Impact)          3D 122 × 171 × 152 — cadastro 171 × 122
--   9NLD1014 = 9NL-D1014 Instinct Dual Leg Ext/Curl  3D 128 ×  98 × 139 — cadastro 142 × 94 (14 cm a menos no 3D)
--   9NPM9601 = 9NP-M9601 4 Station (Multi-Station)   3D 190 × 387 × 237 — cadastro sem medida
--   HSSC3    = HSSC3 Shoulder Chest (HumanSport)     3D 146 × 179 × 163 — cadastro 114 × 160 (o 3D conta os braços de cabo abertos)
--   IPVP     = IPVP5 Chest Press (Inspiration)       3D 101 × 156 × 189 — cadastro sem medida (o arquivo não diz a geração)
--   TDL1131  = NP-L1131 Leverage Glute Drive         3D 152 × 155 ×  87 — cadastro 157,5 × 152,5 (mesma máquina;
--              o arquivo é o da Throwdown, com a base de trilhos retos em vez da lateral trapezoidal da foto)
-- Comprimidos com glTF-Transform 4.5.1 (piso em 0, centro da base, meshopt, WebP 1024); a Abdutora e o HSSC3 tiveram
-- a malha da estrutura reduzida no Blender (661 mil → 190 mil e 597 mil → 174 mil faces; 169 MB → 4,9 MB e 97 MB → 4,3 MB).
-- Altura = a do 3D, em cm. Só preenche onde está vazio — não sobrescreve 3D nem altura já cadastrados, e não mexe em
-- comprimento/largura (a ficha avisa quando o 3D difere e oferece «Usar medidas do 3D»).
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url like '/care/modelos-3d/nt-%';
with v(id, url, altura) as (values
  ('520c9799-5255-49f4-8520-59ab60f3512a', '/care/modelos-3d/nt-impact-abdutora-9na-s1307.glb', 152),            -- 9NA-S1307
  ('257bbfee-65d3-41bb-8749-9e0b6667d484', '/care/modelos-3d/nt-instinct-dual-leg-ext-curl-9nl-d1014.glb', 139),  -- 9NL-D1014
  ('b82fc5aa-b1ae-4c8c-abd0-6f76038bba32', '/care/modelos-3d/nt-multistation-4-station-9np-m9601.glb', 237),      -- 9NP-M9601
  ('7c00bd78-9999-40d3-b8f1-6d1e7313d5d6', '/care/modelos-3d/nt-humansport-shoulder-chest-hssc3.glb', 163),       -- HSSC3
  ('068a9e29-a08f-4e11-a51b-530eb0d3c36b', '/care/modelos-3d/nt-inspiration-chest-press-ipvp.glb', 189),          -- IPVP5
  ('4d70cd21-6814-4632-b89d-e55ae1e9e065', '/care/modelos-3d/nt-leverage-glute-drive-tdl1131.glb', 87)            -- NP-L1131
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
