-- Modelo 3D da Nautilus (Core Health & Fitness) para 133 produtos do Care que estavam sem 3D (20/10/2026).
-- Fonte: a biblioteca da Core H&F distribuída no ECDESIGN5 (Assortments/Core Health & Fitness/Nautilus, 295 .ecdv).
-- O formato .ecdv foi decifrado e convertido em GLB pelo ecdv2glb.py (~/Downloads/nautilus-ecdesign/_scripts).
-- Comprimidos com glTF-Transform 4.5.1 (center --pivot below; optimize meshopt, WebP 1024): 131 arquivos, 33 MB.
-- Casados pelo código do fabricante quando ele está no nome do arquivo; nos demais, pelo nome do aparelho (coluna nota).
-- Conferidos por render (folhas em ~/Downloads/nautilus-ecdesign/conferencia). Os 18 com diferença > 25 cm na pegada
-- são o mesmo aparelho com acessório no 3D: barra e anilhas (bancos olímpicos, Leverage), braços de cabo abertos (HSFT3, HSLP3).
-- Inspiration: o Care tem a geração 5 (IP**5) e o ECDESIGN, a 3 (IP**3) — mesmo desenho.
-- Altura = a do 3D, em cm. Só preenche onde está vazio; não mexe em comprimento/largura.
-- Ficaram de fora (sem arquivo correspondente): NP-L1145, NP-L8509, 9NP-R8005, 9-HDP6D, 9-HDP6D-BB2-SA, 9-HDP6D-LFHR,
--   9-HDP4D-BB2, 9-HDP4D-BB2-SA, HDP4-BB2, HDP6-BB2.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url like '/care/modelos-3d/nt-%' and model_3d_url not in (<os 6 da 0079>);
--             (os 6 da 0079 são nt-impact-abdutora-9na-s1307, nt-instinct-dual-leg-ext-curl-9nl-d1014,
--              nt-multistation-4-station-9np-m9601, nt-humansport-shoulder-chest-hssc3, nt-inspiration-chest-press-ipvp,
--              nt-leverage-glute-drive-tdl1131)
with v(id, url, altura) as (values
  ('08f0240e-2548-47f3-88fe-d60360bb2c77', '/care/modelos-3d/nt-benches-b7202-oly-flat-bench-9np-b7202.glb', 124),  -- 9NP-B7202  3D 218 × 184 × 124 — cadastro 185.0 × 165.0
  ('2f967289-8565-45c0-9084-afafb29dfd90', '/care/modelos-3d/nt-benches-b7203-oly-incline-bench-9np-b7203.glb', 149),  -- 9NP-B7203  3D 218 × 175 × 149 — cadastro 150.0 × 130.0
  ('1e359a35-6428-499b-a7a6-f3980047ef76', '/care/modelos-3d/nt-benches-b7204-oly-decline-bench-9np-b7204.glb', 124),  -- 9NP-B7204  3D 218 × 233 × 124 — cadastro 178.0 × 127.0
  ('d994e524-50e3-4432-9cd6-75f05fe67465', '/care/modelos-3d/nt-benches-b7205-oly-military-press-9np-b7205.glb', 187),  -- 9NP-B7205  3D 218 × 153 × 187 — cadastro 165.0 × 188.0
  ('8636370e-931a-4086-aa99-564856add382', '/care/modelos-3d/nt-benches-b7506-multi-adjust-bench-9np-b7506.glb', 52),  -- 9NP-B7506  3D 67 × 139 × 52 — cadastro 140.0 × 69.0
  ('d30e22a2-1dac-43db-b92c-10bba4545894', '/care/modelos-3d/nt-benches-b7507-flat-bench-9np-b7507.glb', 52),  -- 9NP-B7507  3D 67 × 138 × 52 — cadastro 140.0 × 69.0
  ('ff9e0a89-90c0-458f-a0a7-946420d4ba22', '/care/modelos-3d/nt-benches-b7508-adjustable-decline-bench-9np-b7508.glb', 49),  -- 9NP-B7508  3D 67 × 160 × 49 — cadastro 135.0 × 86.0
  ('a219e821-171d-4d80-bcf5-de68a1ea44ac', '/care/modelos-3d/nt-benches-b7509-arm-curl-bench-9np-b7509.glb', 102),  -- 9NP-B7509  3D 154 × 110 × 102 — cadastro 109.0 × 76.0
  ('2cca09e3-d68c-4999-9f8f-b215b831b694', '/care/modelos-3d/nt-benches-b7510-abdominal-bench-9np-b7510.glb', 115),  -- 9NP-B7510  3D 89 × 137 × 115 — cadastro 140.0 × 89.0
  ('5364cbe3-fc54-4761-a499-b3371d5c4fa8', '/care/modelos-3d/nt-benches-b7511-pu-dip-leg-raise-bench-9np-b7511.glb', 227),  -- 9NP-B7511  3D 122 × 154 × 227 — cadastro 155.0 × 122.0
  ('de3f4d98-2ea7-462b-b846-4f4b10e4c170', '/care/modelos-3d/nt-benches-b7514-45-deg-back-extension-9np-b7514.glb', 77),  -- 9NP-B7514  3D 89 × 136 × 77 — cadastro 135.0 × 86.0
  ('54674269-be10-449d-ae8c-e4d49c1209e9', '/care/modelos-3d/nt-benches-b7514-45-deg-back-extension-9np-b7514.glb', 77),  -- 9TD-B7514  3D 89 × 136 × 77 — cadastro 135.0 × 86.0 (mesmo banco da 9NP-B7514 (versão Throwdown))
  ('af478ce4-fbd3-4e8b-bb12-a21f0f1ee929', '/care/modelos-3d/nt-benches-b7515-standing-arm-curl-9np-b7515.glb', 123),  -- 9NP-B7515  3D 75 × 99 × 123 — cadastro 99.0 × 76.0
  ('4754858a-6b21-4329-b059-2369e242c572', '/care/modelos-3d/nt-benches-b7516-triceps-seat-bench-9np-b7516.glb', 96),  -- 9NP-B7516  3D 67 × 85 × 96 — cadastro 86.0 × 69.0
  ('0323ecbf-19a1-42ce-b2b0-dfc152a3666f', '/care/modelos-3d/nt-benches-leg-raise-dip-ip-b7517-9np-b7517.glb', 174),  -- 9NP-B7517  3D 70 × 154 × 174 — cadastro 155.0 × 71.0
  ('e453f823-d907-4f40-9f15-5191530f52ee', '/care/modelos-3d/nt-benches-stool-9np-b7521.glb', 44),  -- 9NP-B7521  3D 79 × 68 × 44 — cadastro 68.0 × 79.0 (pelo nome (Utility Stool))
  ('2ddd87a1-8af9-4c46-8393-aab21677d25c', '/care/modelos-3d/nt-benches-gluteham-9np-b7522.glb', 111),  -- 9NP-B7522  3D 166 × 101 × 111 — cadastro 182.0 × 110.0 (pelo nome)
  ('3eab7336-24fb-4d54-91b7-69e2586855ff', '/care/modelos-3d/nt-benches-stretch-bench-9np-b7524.glb', 95),  -- 9NP-B7524  3D 68 × 131 × 95 — cadastro 132.0 × 71.0 (pelo nome)
  ('69bf5d2b-b8bb-4aa4-bba9-0da8cab962b8', '/care/modelos-3d/nt-benches-r8005-power-cage-9np-r8006.glb', 228),  -- 9NP-R8006  3D 159 × 188 × 228 — cadastro 174.0 × 160.0 (arquivo chama r8005 mas é a gaiola sozinha (a R8005 do Care é o combo com plataforma))
  ('9643bc20-af78-4da7-ad0f-1739152cf76d', '/care/modelos-3d/nt-benches-r7512-oly-weight-tree-9np-r7512.glb', 103),  -- 9NP-R7512  3D 67 × 89 × 103 — cadastro 89.0 × 69.0
  ('8f643801-5ac6-4a5d-a19b-bb938a72e1e1', '/care/modelos-3d/nt-benches-r7513-oly-weight-tree-4-side-9np-r7513.glb', 112),  -- 9NP-R7513  3D 96 × 96 × 112 — cadastro 71.0 × 71.0
  ('ece1e147-b5c3-4fa0-bf3f-8aee44ed044c', '/care/modelos-3d/nt-benches-r8008-oly-squat-rack-9np-r8008.glb', 200),  -- 9NP-R8008  3D 203 × 181 × 200 — cadastro 180.0 × 203.0
  ('6cc4f4f6-af65-49c6-9683-bae69c06624d', '/care/modelos-3d/nt-benches-r8009-single-dumbell-rack-9np-r8009.glb', 66),  -- 9NP-R8009  3D 229 × 70 × 66 — cadastro 71.0 × 229.0
  ('b2fd0a66-f2ff-4ec4-9f92-49b9a6a0a7e2', '/care/modelos-3d/nt-benches-r8012-barbell-rack-9np-r8012.glb', 135),  -- 9NP-R8012  3D 87 × 95 × 135 — cadastro 97.0 × 91.0
  ('2caa051b-fdde-442b-960d-e0096b5d0885', '/care/modelos-3d/nt-benches-r8013-accessory-rack-9np-r8013.glb', 129),  -- 9NP-R8013  3D 70 × 89 × 129 — cadastro 89.0 × 71.0
  ('10356d66-12e4-4e30-a236-a7292ab459a4', '/care/modelos-3d/nt-benches-r8014-3-tier-beauty-bell-rack-9np-r8014.glb', 102),  -- 9NP-R8014  3D 102 × 81 × 102 — cadastro 102.0 × 81.0
  ('23a287ba-44bf-410e-8dc4-3c37e2621cf6', '/care/modelos-3d/nt-benches-r8010-double-dumbell-rack-9np-r8022.glb', 66),  -- 9NP-R8022  3D 229 × 70 × 66 — cadastro 229.0 × 71.0 (pelo nome (arquivo r8010))
  ('819e454f-7ee2-49c1-b6f3-f606a5358ea6', '/care/modelos-3d/nt-benches-r8011-triple-dumbell-rack-9np-r8023.glb', 100),  -- 9NP-R8023  3D 229 × 96 × 100 — cadastro 97.0 × 229.0 (pelo nome (arquivo r8011))
  ('2d72397e-38e0-4df8-8765-5d7192f1aa66', '/care/modelos-3d/nt-humansport-human-arm-crunch-hsac3.glb', 176),  -- HSAC3  3D 112 × 120 × 176 — cadastro 109.0 × 99.0 (versão preta)
  ('fe37d589-e2ee-4737-a5cb-f353cd77001b', '/care/modelos-3d/nt-humansport-freedom-trainer-dual-stack-black-hsft3.glb', 204),  -- HSFT3  3D 294 × 107 × 204 — cadastro 108.0 × 191.0 (versão preta)
  ('c363f4a1-aeea-4b68-ab01-52d96e97aaba', '/care/modelos-3d/nt-humansport-human-lat-pulley-hslp3.glb', 214),  -- HSLP3  3D 305 × 143 × 214 — cadastro 147.0 × 147.0 (versão preta)
  ('1089580e-7373-4bdd-82e4-874928f72b49', '/care/modelos-3d/nt-humansport-human-pull-lift-hspl3.glb', 239),  -- HSPL3  3D 107 × 192 × 239 — cadastro 198.0 × 99.0 (versão preta)
  ('22dd4f17-6af3-486a-80b1-ced21e4d8157', '/care/modelos-3d/nt-impact-impact-leg-curl-la-s1301-9na-s1301.glb', 152),  -- 9NA-S1301  3D 94 × 179 × 152 — cadastro 180.0 × 97.0
  ('4dda677c-57f9-4511-8eb1-a7c1b08d8f8a', '/care/modelos-3d/nt-impact-s1305-seated-leg-press-9na-s1305.glb', 163),  -- 9NA-S1305  3D 119 × 188 × 163 — cadastro 187.0 × 119.0
  ('82b236e5-83b3-4906-b2fd-c4a9fc76f6de', '/care/modelos-3d/nt-impact-impact-adductor-la-s1308-9na-s1308.glb', 152),  -- 9NA-S1308  3D 120 × 141 × 152 — cadastro 171.0 × 122.0
  ('877f352a-7f64-4f28-a8c0-744c60280e50', '/care/modelos-3d/nt-impact-s1309-standing-calf-9na-s1309.glb', 156),  -- 9NA-S1309  3D 107 × 126 × 156 — cadastro 104.0 × 124.0
  ('867587f0-7885-4abb-9929-8d01839fd3f3', '/care/modelos-3d/nt-impact-s1311-kneeling-leg-curl-9na-s1311.glb', 152),  -- 9NA-S1311  3D 104 × 132 × 152 — cadastro 130.0 × 112.0
  ('f4f4d989-f018-4cf6-95dc-c94ffbc67a2f', '/care/modelos-3d/nt-impact-s1312-leg-extension-side-mount-9na-s1312.glb', 152),  -- 9NA-S1312  3D 96 × 141 × 152 — cadastro 97.0 × 145.0
  ('a02d319b-f697-48d4-b330-eff3f34c6592', '/care/modelos-3d/nt-impact-impact-seated-leg-curl-9na-s1313.glb', 152),  -- 9NA-S1313  3D 94 × 177 × 152 — cadastro 178.0 × 99.0
  ('fe753a0c-08ff-4961-949d-a1bb1f592d0a', '/care/modelos-3d/nt-impact-s2301-incline-press-9na-s2301.glb', 152),  -- 9NA-S2301  3D 127 × 195 × 152 — cadastro 191.0 × 130.0
  ('8cea6ce2-e817-4fcc-b7d0-5fd912c83366', '/care/modelos-3d/nt-impact-s3301-vertical-row-9na-s3301.glb', 152),  -- 9NA-S3301  3D 115 × 152 × 152 — cadastro 157.0 × 114.0
  ('9dd3c0aa-482d-45fc-9418-2353ddcb544c', '/care/modelos-3d/nt-impact-s3302-low-back-9na-s3302.glb', 152),  -- 9NA-S3302  3D 117 × 147 × 152 — cadastro 135.0 × 117.0
  ('5ffd87ac-d467-494f-981d-943c3eb93779', '/care/modelos-3d/nt-impact-s3303-fixed-lat-9na-s3303.glb', 205),  -- 9NA-S3303  3D 106 × 161 × 205 — cadastro 163.0 × 109.0
  ('fefed479-69d9-4d0e-978b-d07ea1d87ab0', '/care/modelos-3d/nt-impact-s3305-lat-pull-down-9na-s3305.glb', 249),  -- 9NA-S3305  3D 120 × 151 × 249 — cadastro 119.0 × 140.0
  ('80af5183-d15c-4e9b-a161-fcf8af88ca27', '/care/modelos-3d/nt-impact-s3306-low-row-9na-s3306.glb', 219),  -- 9NA-S3306  3D 74 × 230 × 219 — cadastro 228.6 × 72.0
  ('3d6b9dee-1fac-4c16-ba83-fcecedea117b', '/care/modelos-3d/nt-impact-s4301-chest-press-9na-s4301.glb', 152),  -- 9NA-S4301  3D 135 × 118 × 152 — cadastro 127.0 × 132.0
  ('d258f5d8-d542-4772-b80e-b4f77118b408', '/care/modelos-3d/nt-impact-s4302-delt-raise-9na-s4302.glb', 152),  -- 9NA-S4302  3D 132 × 116 × 152 — cadastro 130.0 × 117.0
  ('fcf7089e-d920-4126-ac7a-9274da7c7c3c', '/care/modelos-3d/nt-impact-s4304-delt-fly-9na-s4304.glb', 200),  -- 9NA-S4304  3D 74 × 126 × 200 — cadastro 127.0 × 76.0
  ('279cca41-10d2-4038-9fa2-31e5fea184cd', '/care/modelos-3d/nt-impact-s4307-shoulder-press-9na-s4307.glb', 152),  -- 9NA-S4307  3D 134 × 162 × 152 — cadastro 163.0 × 135.0
  ('302989a2-f70c-4777-93c3-874abc57de9b', '/care/modelos-3d/nt-impact-s5301-bicep-curl-9na-s5301.glb', 152),  -- 9NA-S5301  3D 119 × 148 × 152 — cadastro 147.0 × 117.0
  ('a739cc03-1e2b-4e51-9f21-57f69646aba2', '/care/modelos-3d/nt-impact-s5302-triceps-extension-9na-s5302.glb', 152),  -- 9NA-S5302  3D 118 × 119 × 152 — cadastro 119.0 × 117.0
  ('e1fe9793-7b8e-47e9-9750-6dae80091ec4', '/care/modelos-3d/nt-impact-s5303-dip-machine-9na-s5303.glb', 163),  -- 9NA-S5303  3D 111 × 137 × 163 — cadastro 140.0 × 107.0
  ('5f523106-5b5d-4fd6-a1a9-c1fbb86cca63', '/care/modelos-3d/nt-impact-s6301-abdominal-9na-s6301.glb', 152),  -- 9NA-S6301  3D 112 × 149 × 152 — cadastro 150.0 × 109.0
  ('1f70d865-be70-459e-9ca6-6e90ef7c3284', '/care/modelos-3d/nt-impact-s6302-chin-dip-assist-9na-s6334.glb', 232),  -- 9NA-S6334  3D 125 × 156 × 232 — cadastro 127.0 × 152.0 (pelo nome (arquivo s6302))
  ('09d90bad-ce25-4132-b7e5-c5d401c87103', '/care/modelos-3d/nt-inspiration-ipaa3-abductionadduction-ipaa5.glb', 163),  -- IPAA5  3D 140 × 142 × 163 — cadastro 142.0 × 140.0 (arquivo da geração 3)
  ('ade41479-96a9-4b9e-a271-3b7d972c5fa3', '/care/modelos-3d/nt-inspiration-ipac3-abdominalcrunch-ipac5.glb', 163),  -- IPAC5  3D 132 × 130 × 163 — cadastro 130.0 × 132.0 (arquivo da geração 3)
  ('b447273f-a7d8-4f17-976f-9285645bdb96', '/care/modelos-3d/nt-inspiration-ipba3-bilateralarmcurl-ipba5.glb', 163),  -- IPBA5  3D 142 × 109 × 163 — cadastro 114.0 × 142.0 (arquivo da geração 3)
  ('52e87f1d-698d-4a96-b8cd-05b33be26840', '/care/modelos-3d/nt-inspiration-ipbc3-bicepscurl-ipbc5.glb', 163),  -- IPBC5  3D 142 × 114 × 163 — cadastro 114.0 × 142.0 (arquivo da geração 3)
  ('9a6cc1cd-6f32-4cdc-bbea-05487998918d', '/care/modelos-3d/nt-inspiration-ipbe3-backextension-ipbe5.glb', 163),  -- IPBE5  3D 130 × 127 × 163 — cadastro 127.0 × 130.0 (arquivo da geração 3)
  ('34ca06bf-ed1a-44c1-8845-f64337f5cf72', '/care/modelos-3d/nt-inspiration-ipdr3-deltoidraise-ipdr5.glb', 163),  -- IPDR5  3D 132 × 119 × 163 — cadastro 119.0 × 132.0 (arquivo da geração 3)
  ('847320bc-e654-4061-8f2e-ad2dc0e6bab1', '/care/modelos-3d/nt-inspiration-ipgm3-glutepress-ipgm5.glb', 163),  -- IPGM5  3D 114 × 191 × 163 (arquivo da geração 3)
  ('6d7432bc-bad1-4237-9c5e-5a063bf8678a', '/care/modelos-3d/nt-inspiration-iplc3-legcurl-iplc5.glb', 163),  -- IPLC5  3D 117 × 163 × 163 — cadastro 163.0 × 117.0 (arquivo da geração 3)
  ('c2266c10-c8d5-4a3c-a274-5ee493f13b6a', '/care/modelos-3d/nt-inspiration-iple3-legextension-iple5.glb', 163),  -- IPLE5  3D 122 × 135 × 163 — cadastro 135.0 × 122.0 (arquivo da geração 3)
  ('d5860d4f-0574-4058-9bc0-41ea7c69d737', '/care/modelos-3d/nt-inspiration-iplp3-legpress-iplp5.glb', 163),  -- IPLP5  3D 137 × 187 × 163 — cadastro 187.0 × 137.0 (arquivo da geração 3)
  ('8cbb3569-ab48-4cab-ab43-57f8f01e4bb3', '/care/modelos-3d/nt-inspiration-ippd3-latpulldown-ippd5.glb', 196),  -- IPPD5  3D 140 × 140 × 196 — cadastro 140.0 × 140.0 (arquivo da geração 3)
  ('8afee322-7da3-48b5-942a-7dce50989818', '/care/modelos-3d/nt-inspiration-ippf3-pecfly-ippf5.glb', 203),  -- IPPF5  3D 147 × 117 × 203 — cadastro 117.0 × 147.0 (arquivo da geração 3)
  ('7ecf6ad1-a5a5-44f2-b51a-e3bc8c3c6986', '/care/modelos-3d/nt-inspiration-ippo3-pullover-ippo5.glb', 163),  -- IPPO5  3D 147 × 147 × 163 — cadastro 147.0 × 147.0 (arquivo da geração 3)
  ('ef458b88-0019-4d92-b0a8-4a5d5950b9c4', '/care/modelos-3d/nt-inspiration-iprt3-rotary-torso-iprt5.glb', 162),  -- IPRT5  3D 147 × 107 × 162 — cadastro 86.0 × 147.0 (arquivo da geração 3)
  ('338f31c0-ad55-4365-9f45-e17b06961e25', '/care/modelos-3d/nt-inspiration-ipsp3-shoulderpress-ipsp5.glb', 163),  -- IPSP5  3D 147 × 152 × 163 (arquivo da geração 3)
  ('8b3842de-e9d8-4951-b005-912d75033ce6', '/care/modelos-3d/nt-inspiration-iptd3-tricepdip-iptd5.glb', 163),  -- IPTD5  3D 134 × 137 × 163 — cadastro 147.0 × 132.0 (arquivo da geração 3)
  ('38690114-5097-4f30-8426-c5dd6507511a', '/care/modelos-3d/nt-inspiration-ipte3-tricepextension-ipte5.glb', 163),  -- IPTE5  3D 142 × 109 × 163 — cadastro 135.0 × 122.0 (arquivo da geração 3)
  ('a5e936fe-c93c-4276-9f1e-dc050ae96913', '/care/modelos-3d/nt-inspiration-ipvr3-verticalrow-ipvr5.glb', 196),  -- IPVR5  3D 127 × 114 × 196 — cadastro 114.0 × 127.0 (arquivo da geração 3)
  ('b40ed836-4822-4e33-a3b0-65c712ed5cea', '/care/modelos-3d/nt-inspiration-ipda3-dualadjustablepulley-np-d9302.glb', 225),  -- NP-D9302  3D 176 × 121 × 225 — cadastro 118.0 × 157.0 (pelo nome (Inspiration Dual Adj Pulley))
  ('bef6b691-9302-4d60-8c3a-106aab2dd9c2', '/care/modelos-3d/nt-instinct-adj-ab-decline-bench-in-b7200-9nn-b7200.glb', 94),  -- 9NN-B7200  3D 72 × 123 × 94 — cadastro 135.0 × 64.0
  ('7e9370dc-5ea5-4d11-916c-5d26bc8d643e', '/care/modelos-3d/nt-instinct-olympic-incline-bench-9nn-b7201.glb', 176),  -- 9NN-B7201  3D 183 × 165 × 176 — cadastro 160.0 × 155.0
  ('bd0e8d92-da8f-468b-b384-edb06c0f6958', '/care/modelos-3d/nt-instinct-multi-adjustable-bench-b7501-9nn-b7501.glb', 74),  -- 9NN-B7501  3D 87 × 116 × 74 — cadastro 135.0 × 69.0
  ('276265d4-a4f9-4e40-910e-e339c0577021', '/care/modelos-3d/nt-instinct-45degree-back-extension-9nn-b7502.glb', 79),  -- 9NN-B7502  3D 89 × 118 × 79 — cadastro 137.0 × 81.0
  ('eff6b819-3743-4f8e-bc7f-f502cb787703', '/care/modelos-3d/nt-instinct-olympic-flat-bench-9nn-b7503.glb', 137),  -- 9NN-B7503  3D 192 × 154 × 137 — cadastro 160.0 × 155.0
  ('6e42ca60-12dc-4303-accd-e76a012527c0', '/care/modelos-3d/nt-instinct-abbench-9nn-b7505.glb', 106),  -- 9NN-B7505  3D 155 × 94 × 106 — cadastro 135.0 × 64.0 (pelo nome)
  ('d996c708-50a2-46de-9347-cac178a1d034', '/care/modelos-3d/nt-instinct-instinct-mab100-9nn-b7506.glb', 44),  -- 9NN-B7506  3D 65 × 159 × 44 — cadastro 155.0 × 64.0 (pelo nome (MAB100))
  ('c375fd68-a439-454c-9cb9-31bdd723a841', '/care/modelos-3d/nt-instinct-dumbbell-rack-10pair-2tier-9nn-r8001.glb', 97),  -- 9NN-R8001  3D 219 × 88 × 97 — cadastro 80.5 × 267.0 (pelo nome)
  ('78f26046-dece-474b-ac93-16f6139cb209', '/care/modelos-3d/nt-instinct-dumbbell-rack-10pair-3tier-9nn-r8002.glb', 103),  -- 9NN-R8002  3D 208 × 77 × 103 — cadastro 95.5 × 175.0 (pelo nome)
  ('e25a48dd-9082-478c-a1d4-d22860c7dc06', '/care/modelos-3d/nt-instinct-3-tier-dumbbell-rack-9nn-r8003-60aas.glb', 112),  -- 9NN-R8003-60AAS  3D 190 × 93 × 112 — cadastro 164.0 × 93.0 (pelo nome)
  ('f63fc483-24e9-4b17-b98f-27218af4cd85', '/care/modelos-3d/nt-instinct-accessory-rack-9nn-r8015-60aas.glb', 220),  -- 9NN-R8015-60AAS  3D 164 × 69 × 220 — cadastro 76.2 × 178.0 (pelo nome)
  ('b6095b7f-009c-456d-9330-dbb9821c1634', '/care/modelos-3d/nt-instinct-vertical-dumbbell-rack-9nn-r8016-60aas.glb', 147),  -- 9NN-R8016-60AAS  3D 80 × 63 × 147 — cadastro 61.0 × 77.5 (pelo nome)
  ('28cd6e47-3cae-451c-bbd3-83200be9070c', '/care/modelos-3d/nt-instinct-instinct-half-rack-9nn-r8303aas.glb', 229),  -- 9NN-R8303AAS  3D 220 × 141 × 229 — cadastro 139.7 × 221.0 (pelo nome)
  ('6c6e0756-a0e7-456e-8198-a98956337d85', '/care/modelos-3d/nt-instinct-leg-press-calf-raise-9nl-d1013.glb', 131),  -- 9NL-D1013  3D 161 × 106 × 131 — cadastro 188.0 × 99.0 (pelo nome)
  ('3cb252cd-2631-4c10-9df9-0ec672f182b9', '/care/modelos-3d/nt-instinct-dualinner-outerthigh-9nl-d1015.glb', 137),  -- 9NL-D1015  3D 150 × 69 × 137 — cadastro 145.0 × 69.0 (pelo nome)
  ('5e49334c-ce4e-478f-9358-55344f9e9548', '/care/modelos-3d/nt-instinct-instinct-dual-adj-pulley-9nl-d2002.glb', 208),  -- 9NL-D2002  3D 175 × 120 × 208 — cadastro 113.0 × 157.0 (pelo nome)
  ('9ac19b17-83ea-4d05-b8cc-00c13d668536', '/care/modelos-3d/nt-instinct-dual-pec-fly-raerde-9nl-d2110.glb', 188),  -- 9NL-D2110  3D 117 × 138 × 188 — cadastro 137.0 × 127.0 (pelo nome)
  ('a8f066b5-95c4-4c69-ad93-3a017264c621', '/care/modelos-3d/nt-instinct-dualmultipress-9nl-d2120.glb', 132),  -- 9NL-D2120  3D 166 × 133 × 132 — cadastro 188.0 × 140.0 (pelo nome)
  ('be742b3f-9573-4eb7-81e8-6b9ae52ed2bd', '/care/modelos-3d/nt-instinct-duallatpulldown-verticalrow-9nl-d3340.glb', 203),  -- 9NL-D3340  3D 123 × 130 × 203 — cadastro 127.0 × 119.0 (pelo nome)
  ('5e0945c0-0736-4df5-9f43-8211bbc4ce68', '/care/modelos-3d/nt-instinct-dual-abdominal-lower-back-9nl-d6330.glb', 144),  -- 9NL-D6330  3D 125 × 110 × 144 — cadastro 114.0 × 102.0 (pelo nome)
  ('68d9e357-e43f-4d02-a98f-07159e7f7f96', '/care/modelos-3d/nt-instinct-legextension-9nl-s1010.glb', 130),  -- 9NL-S1010  3D 119 × 86 × 130 — cadastro 104.0 × 94.0 (pelo nome)
  ('2338c522-9bd1-4471-a1ab-2d92b5ece7da', '/care/modelos-3d/nt-instinct-legcurl-9nl-s1011.glb', 130),  -- 9NL-S1011  3D 120 × 95 × 130 — cadastro 140.0 × 94.0 (pelo nome)
  ('901f13aa-4fcd-46fd-b92e-268d26d326f6', '/care/modelos-3d/nt-instinct-glutepress-9nl-s1012.glb', 133),  -- 9NL-S1012  3D 144 × 68 × 133 — cadastro 170.0 × 94.0 (pelo nome)
  ('94905fd4-3f13-4f84-a8cd-a35527d72f27', '/care/modelos-3d/nt-instinct-chest-press-9nl-s2100.glb', 144),  -- 9NL-S2100  3D 73 × 152 × 144 — cadastro 124.0 × 71.0 (pelo nome)
  ('10085ead-a330-480b-ab43-06e565762839', '/care/modelos-3d/nt-instinct-latpulldown-9nl-s3310.glb', 150),  -- 9NL-S3310  3D 145 × 119 × 150 — cadastro 152.0 × 119.0 (pelo nome)
  ('efe8a044-c7d1-44b9-a87c-ad158b1a4a5a', '/care/modelos-3d/nt-instinct-verticalrow-9nl-s3320.glb', 130),  -- 9NL-S3320  3D 104 × 104 × 130 — cadastro 122.0 × 117.0 (pelo nome)
  ('55608ea4-da0b-4208-9b24-c03418a5769a', '/care/modelos-3d/nt-instinct-shoulderpress-9nl-s4100.glb', 144),  -- 9NL-S4100  3D 129 × 143 × 144 — cadastro 147.0 × 135.0 (pelo nome)
  ('34695368-3d4e-4389-81b5-94502d5e3532', '/care/modelos-3d/nt-instinct-rotary-torso-9nl-s6300.glb', 147),  -- 9NL-S6300  3D 100 × 97 × 147 — cadastro 99.0 × 97.0 (pelo nome)
  ('8807e986-98e9-43fe-83b6-4c8f15070d6d', '/care/modelos-3d/nt-leverage-l2002-chest-press-9np-l2002.glb', 148),  -- 9NP-L2002  3D 142 × 180 × 148 — cadastro 180.0 × 150.0
  ('42e3ec50-0381-47c9-9e6b-9287b36ff196', '/care/modelos-3d/nt-leverage-leverage-incline-press-ip-l2003-9np-l2003.glb', 130),  -- 9NP-L2003  3D 128 × 193 × 130 — cadastro 193.0 × 130.0
  ('cedd2731-9e3a-4c0d-949a-eac9e95848c4', '/care/modelos-3d/nt-leverage-l2004-decline-press-9np-l2004.glb', 124),  -- 9NP-L2004  3D 146 × 206 × 124 — cadastro 206.0 × 147.0
  ('d8d0cda6-a536-40b0-8413-abbd2f3beb07', '/care/modelos-3d/nt-leverage-l3003-lat-pull-down-9np-l3003.glb', 205),  -- 9NP-L3003  3D 128 × 206 × 205 — cadastro 206.0 × 130.0
  ('e5bb8374-8e22-4735-ba42-205c4b91ddd9', '/care/modelos-3d/nt-leverage-l3004-low-row-9np-l3004.glb', 117),  -- 9NP-L3004  3D 128 × 201 × 117 — cadastro 201.0 × 130.0
  ('ee88d80c-f78f-4490-b902-3fb5079cc43e', '/care/modelos-3d/nt-leverage-l3005-high-row-9np-l3005.glb', 186),  -- 9NP-L3005  3D 128 × 219 × 186 — cadastro 218.0 × 130.0
  ('ebcc85e8-207b-433c-bf43-8015ffab9b9d', '/care/modelos-3d/nt-leverage-leverage-deadlift-shrug-9np-l3006.glb', 79),  -- 9NP-L3006  3D 171 × 185 × 79 — cadastro 188.0 × 156.0 (pelo nome)
  ('6fd3a5a7-3efa-4d25-93b1-9f1d5e7382ae', '/care/modelos-3d/nt-leverage-l4002-shoulder-press-9np-l4002.glb', 148),  -- 9NP-L4002  3D 134 × 181 × 148 — cadastro 180.0 × 130.0
  ('2f9c4c25-9794-4906-a8e5-26bde473c7ff', '/care/modelos-3d/nt-leverage-l5002-biceps-curl-9np-l5002.glb', 103),  -- 9NP-L5002  3D 157 × 154 × 103 — cadastro 155.0 × 157.0
  ('a4688688-1471-4ea1-befd-5cf21f7c8789', '/care/modelos-3d/nt-leverage-leverage-9np-l5003-abdominalcrunch.glb', 153),  -- 9NP-L5003  3D 157 × 153 × 153 — cadastro 157.0 × 156.0
  ('5bc5547f-b584-4ab8-9941-9d280b25c12e', '/care/modelos-3d/nt-leverage-power-squat-l1142-us-9np-l1142.glb', 129),  -- 9NP-L1142  3D 123 × 230 × 129 — cadastro 218.0 × 130.0
  ('5a58e079-1cb8-4dc5-9e1b-75ce085adbad', '/care/modelos-3d/nt-leverage-pendulum-squat-sh033-cr-zj-9np-l1143.glb', 179),  -- 9NP-L1143  3D 147 × 240 × 179 — cadastro 241.0 × 142.0 (pelo nome (arquivo SH033-CR-ZJ))
  ('be167422-4a71-467e-8669-74adf0ea605f', '/care/modelos-3d/nt-leverage-np3-l3007-leg-ext-9np3-l3007.glb', 110),  -- 9NP3-L3007  3D 133 × 195 × 110 — cadastro 185.0 × 101.0
  ('87e986a2-f7f2-4d3e-a22c-a2b6358a9a35', '/care/modelos-3d/nt-leverage-np3-l3008-lying-leg-curl-9np3-l3008.glb', 87),  -- 9NP3-L3008  3D 138 × 186 × 87 — cadastro 186.0 × 139.0
  ('b5059d5f-886e-4c25-a13e-1d3196367979', '/care/modelos-3d/nt-leverage-np3-l5004-triceps-dip-9np3-l5004.glb', 96),  -- 9NP3-L5004  3D 160 × 204 × 96 — cadastro 156.0 × 161.0
  ('a1e6935d-0239-43cd-a5e9-0adc5cc2f936', '/care/modelos-3d/nt-leverage-bicep-curl-np3-l5005-9np3-l5005.glb', 112),  -- 9NP3-L5005  3D 158 × 155 × 112 — cadastro 155.0 × 157.0
  ('525d4c9f-3b9b-49d4-b5ec-3e1459eb18f7', '/care/modelos-3d/nt-plate-loaded-l1110-tilt-seated-calf-np-l1110.glb', 94),  -- NP-L1110  3D 67 × 146 × 94 — cadastro 147.0 × 69.0
  ('a3995744-f0fe-40e4-9131-78b8a43ab9fe', '/care/modelos-3d/nt-plate-loaded-plate-loaded-standing-calf-np-l1112.glb', 188),  -- NP-L1112  3D 103 × 191 × 188 — cadastro ? × 186.0 (pelo nome)
  ('5ab57f41-5afe-4f13-b05d-0321e198f991', '/care/modelos-3d/nt-plate-loaded-l1130-hack-squat-linear-np-l1130.glb', 121),  -- NP-L1130  3D 182 × 235 × 121 — cadastro 236.0 × 182.0
  ('ef19cb7c-bdde-4e8d-90a7-ad430123a1d5', '/care/modelos-3d/nt-plate-loaded-plate-loaded-belt-squat-np-l1132.glb', 158),  -- NP-L1132  3D 122 × 206 × 158 — cadastro 110.0 × 182.0 (pelo nome)
  ('956e9673-9e3d-4152-bc04-0fc9b6cfd7da', '/care/modelos-3d/nt-plate-loaded-l1140-angled-leg-press-linear-np-l1141.glb', 147),  -- NP-L1141  3D 182 × 227 × 147 — cadastro 229.0 × 182.0 (pelo nome (arquivo l1140))
  ('f6a4d4c1-4608-4d78-9eb9-628c7b5b8f0b', '/care/modelos-3d/nt-plate-loaded-l3140-incline-lever-row-np-l3140.glb', 123),  -- NP-L3140  3D 86 × 181 × 123 — cadastro 183.0 × 86.0
  ('9591544d-99d2-4a31-b75c-b0aee016b7ea', '/care/modelos-3d/nt-plate-loaded-l8500-smith-machine-np-l8500.glb', 208),  -- NP-L8500  3D 223 × 164 × 208 — cadastro 170.0 × 226.0
  ('b956b702-9c47-4d41-84fd-1d572475c4b6', '/care/modelos-3d/nt-plate-loaded-l8505-max-rack-np-l8507.glb', 228),  -- NP-L8507  3D 191 × 210 × 228 — cadastro 211.0 × 191.0 (pelo nome (Freedom Rack; arquivo l8505))
  ('00b996c8-d801-4df4-afef-67d7703317ca', '/care/modelos-3d/nt-multistation-cross-over-cables-9np-m9201.glb', 230),  -- 9NP-M9201  3D 86 × 402 × 230 (pelo nome)
  ('821ef6af-244b-4afe-8f2e-99ff065779f7', '/care/modelos-3d/nt-multistation-five-station-ip-m9605-9np-m9605.glb', 236),  -- 9NP-M9605  3D 374 × 506 × 236
  ('4cc0c72b-5789-4dbf-9793-acd63b4bb715', '/care/modelos-3d/nt-multistation-nine-station-9np-m9619.glb', 236),  -- 9NP-M9619  3D 374 × 610 × 236 (pelo nome)
  ('13f73f6a-e17e-4649-9975-d96974bdb829', '/care/modelos-3d/nt-multistation-fourteen-station-9np-m9620.glb', 236),  -- 9NP-M9620  3D 374 × 1002 × 236 (pelo nome)
  ('830dd1e9-e29d-4c52-b433-5b87ed668899', '/care/modelos-3d/nt-half-rack-hdhr-9-hdhr2.glb', 244),  -- 9-HDHR2  3D 182 × 161 × 244 — cadastro 160.0 × 183.0
  ('4398e6bb-a23b-45ce-ba35-5578023d38f4', '/care/modelos-3d/nt-half-rack-sva-platform-9-hdhr2+9-hdp6d.glb', 245),  -- 9-HDHR2+9-HDP6D  3D 247 × 359 × 245 — cadastro 356.0 × 241.3 (Half Rack 6' SVA or Std Bamboo Platform II)
  ('eeb4282f-3d98-4667-8ecb-4c111a94b63a', '/care/modelos-3d/nt-half-rack-sva-platform-9-hdhr2+9-hdp6d.glb', 245),  -- 9-HDHR2+9-HDP6D-BB2  3D 247 × 359 × 245 — cadastro 356.0 × 241.3 (Half Rack 6' SVA or Std Bamboo Platform II)
  ('637f891b-7e17-4cd2-8ff0-0adc08c032ba', '/care/modelos-3d/nt-half-rack-sva-platform-9-hdp6d-sa.glb', 10)  -- 9-HDP6D-SA  3D 241 × 193 × 10 — cadastro 196.0 × 241.0 (plataforma sozinha 6')
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
