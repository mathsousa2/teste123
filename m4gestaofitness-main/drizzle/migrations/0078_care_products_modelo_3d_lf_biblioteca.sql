-- Modelo 3D oficial da Life Fitness / Hammer Strength para 48 produtos do Care que estavam sem 3D (19/10/2026):
-- biblioteca de layout da Life Fitness (go.lifefitness.com/biblioteca-de-layout, Widen) — MTS, Signature Plate
-- Loaded (SPL), LF Benches & Racks (LBR), HD Elite iD, HD Universe/Perimeter, Axiom Smith, plataforma ISP e o
-- Flat Bench da Hammer. Índice e conferência em ~/Downloads/LifeFitness-biblioteca/indice-por-codigo.csv.
-- Conversão: .skp pelo skp2glb v2 (cor sRGB → linear, texturas com UV); .fbx (MTSBC/CP/IP/LE, LBR-UT, LBR-OT — o
-- LBR-OT.skp do pacote é, na verdade, o Utility Bench) pelo Blender com a cor do FBX (sRGB) convertida para linear.
-- Planos soltos dos .skp (folhas de cena/piso) removidos: ELT-HR/PR-STRD e HDU-CCOR 42/72. Comprimidos com
-- glTF-Transform 4.5.1 (piso em 0, meshopt, WebP 1024).
-- Casados pelo código; equivalências conferidas pelo nome/foto: LUTA = MTSLE; LBR-UB = LBR-UT; ELT-ADJN = HS
-- Multi-Adjustable Bench sem Dock N Lock; HDU-ADJ e HDU-MAB = com Dock N Lock; HDU-CCORDAP-42/42S = Cable CORE 42,
-- 72S = Cable CORE 72; ELT-HR/PR = configuração Standard; ISP = 4×8 (o cadastro mede 131×240).
-- Medidas (pegada do 3D × comprimento/largura do cadastro): 35 de 48 a menos de 15 cm. Diferem porque o 3D conta a
-- barra (LBR-OD/OF/OI/OM/OS), o suporte de anilhas (ELT-HR/PR) ou as alças/braços (MTSSP/HR/FP/KC, LUTA, 18–45 cm);
-- o 72S tem 213 cm e o cadastro repete os 155 do 42.
-- Altura = a do 3D, em cm. Só preenche onde está vazio; não mexe em comprimento/largura.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where id in (<os 48 ids abaixo>);
with v(id, url, altura) as (values
  ('c90891c9-ec83-4558-a535-324605b8f9cb', '/care/modelos-3d/hs-mab-nodnl.glb', 46),  -- ELT-ADJN
  ('ce64299f-021f-4549-a395-550a54e3e930', '/care/modelos-3d/elt-hr-strd.glb', 273),  -- ELT-HR-(STRD or ID)
  ('88b7e069-a3fb-47ae-b733-9793d8f71931', '/care/modelos-3d/elt-pr-strd.glb', 273),  -- ELT-PR-(STRD or ID)
  ('1119a8b0-bd4d-497b-893c-38bc65fa229d', '/care/modelos-3d/fw-fb.glb', 40),  -- FW-FB
  ('081064ca-aa92-4951-b1f7-43b57ff28776', '/care/modelos-3d/hdu-mab-dnl.glb', 50),  -- HDU-ADJ
  ('b4d38548-4eaf-4f9f-a070-30330ae0997b', '/care/modelos-3d/hdu-ccor-42.glb', 245),  -- HDU-CCORDAP-42
  ('d05c1cd6-ab2a-458b-a184-d28dbdf69408', '/care/modelos-3d/hdu-ccor-42.glb', 245),  -- HDU-CCORDAP-42S
  ('7152bf76-b15c-41c0-ac80-c291f0a981fe', '/care/modelos-3d/hdu-ccor-72.glb', 245),  -- HDU-CCORDAP-72S
  ('b996c56c-8685-4e52-91d2-5783cebab87f', '/care/modelos-3d/hdu-mab-dnl.glb', 50),  -- HDU-MAB
  ('c2dcc0ad-82b0-4f08-af1d-a406597e31cd', '/care/modelos-3d/isp-4x8.glb', 8),  -- ISP-4X8 ; ISP-6X8
  ('96865d9f-32a4-4dca-bea5-86c78fc19950', '/care/modelos-3d/lbr-ab.glb', 54),  -- LBR-AB
  ('b5e63bd1-f68c-4e18-92db-00983c8f6cc3', '/care/modelos-3d/lbr-ac.glb', 99),  -- LBR-AC
  ('b3a56dd4-6961-41b2-b45b-550d58f443bd', '/care/modelos-3d/lbr-be.glb', 84),  -- LBR-BE
  ('b65df6d6-c10e-4d9f-a0d2-f182b6005f13', '/care/modelos-3d/lbr-fb.glb', 43),  -- LBR-FB
  ('7968189c-cc6f-4de5-95dc-a487dbf40cd2', '/care/modelos-3d/lbr-lc.glb', 232),  -- LBR-LC
  ('9fa28f0f-c7ca-4dd7-a85e-603f20fda118', '/care/modelos-3d/lbr-ld.glb', 155),  -- LBR-LD
  ('5ad5920e-98c8-4b7a-aaef-f5011d2ed702', '/care/modelos-3d/lbr-od.glb', 127),  -- LBR-OD
  ('0d1e7f93-41ef-49c8-bfcb-06f9b80491ae', '/care/modelos-3d/lbr-of.glb', 130),  -- LBR-OF
  ('dfa2acb7-9900-4bc6-b0a8-c8538b7907a9', '/care/modelos-3d/lbr-oi.glb', 144),  -- LBR-OI
  ('060cb655-fdf5-4587-886a-be0718a6ef07', '/care/modelos-3d/lbr-om.glb', 178),  -- LBR-OM
  ('e86ec8d8-51d3-4211-b2e4-890550592f03', '/care/modelos-3d/lbr-os.glb', 191),  -- LBR-OS
  ('73ad4a4d-aaff-428f-8776-0179717a7df1', '/care/modelos-3d/lbr-ot.glb', 96),  -- LBR-OT
  ('a6a1d3c5-f300-4f4d-9c54-e58cc955860e', '/care/modelos-3d/lbr-ut.glb', 90),  -- LBR-UB
  ('6a3cd19f-5d5a-4d06-b4c6-afda2a96a131', '/care/modelos-3d/mtsle.glb', 135),  -- LUTA
  ('32a3392a-8f80-4505-b58e-55c7104b0f99', '/care/modelos-3d/mtsab.glb', 150),  -- MTSAB
  ('97713d69-710d-4d4d-a8d0-75791885ca1b', '/care/modelos-3d/mtsbc.glb', 151),  -- MTSBC
  ('f06f7c28-14f1-4759-8e80-ebb70fd293a0', '/care/modelos-3d/mtscp.glb', 194),  -- MTSCP
  ('2fbe5119-4cf3-40ab-919d-8a20f04f275c', '/care/modelos-3d/mtsdp.glb', 168),  -- MTSDP
  ('a4354b6c-f1c3-4b93-bbcd-c3999ad96c19', '/care/modelos-3d/mtsfp.glb', 204),  -- MTSFP
  ('c4ff4b74-f9f4-4c6f-be20-b901c59c56e0', '/care/modelos-3d/mtshr.glb', 207),  -- MTSHR
  ('ba358a28-5938-4067-8974-0db20706087a', '/care/modelos-3d/mtsip.glb', 198),  -- MTSIP
  ('0ccae5ba-8fba-4b55-8097-c7c498ddb003', '/care/modelos-3d/mtskc.glb', 135),  -- MTSKC
  ('6ac18526-8225-481f-ae5a-105f752119b8', '/care/modelos-3d/mtsrw.glb', 209),  -- MTSRW
  ('a9683398-5af3-41cd-9500-56ad92c93073', '/care/modelos-3d/mtssp.glb', 195),  -- MTSSP
  ('87925ea2-4e81-4497-82d2-b8538ee1112a', '/care/modelos-3d/mtste.glb', 152),  -- MTSTE
  ('ee1e9279-2040-46cc-8b10-6218fb4b0e72', '/care/modelos-3d/op-sm.glb', 229),  -- OP-SM
  ('2ab1dc15-3d8a-41e2-9a63-0c0243a7af9b', '/care/modelos-3d/splbc.glb', 122),  -- SPLBC
  ('66510aa0-b45c-4de6-8118-bb870dfd0e0a', '/care/modelos-3d/splcalf.glb', 98),  -- SPLCALF
  ('f40cd68a-e315-416d-ba03-4e847f952bc7', '/care/modelos-3d/spldcp.glb', 192),  -- SPLDCP
  ('db87f9eb-93a1-423e-8f08-17b48574f4cc', '/care/modelos-3d/spldip.glb', 94),  -- SPLDIP
  ('77c84566-40b6-4cfb-bcac-b2f9647116a6', '/care/modelos-3d/splhr.glb', 192),  -- SPLHR
  ('082440db-57c9-4941-a155-4c9b77ab9d8b', '/care/modelos-3d/splip.glb', 193),  -- SPLIP
  ('80700da7-75bf-4102-b5a6-58e76b112e21', '/care/modelos-3d/splklc.glb', 128),  -- SPLKLC
  ('ee0b51b6-b47c-4c6f-a218-32e268f6b47c', '/care/modelos-3d/splle.glb', 115),  -- SPLLE
  ('0911a2af-8300-4c5f-93a4-117729703dac', '/care/modelos-3d/splllp.glb', 167),  -- SPLLLP
  ('8b2c8ca5-6ee4-4bc9-ba87-d7f224117adc', '/care/modelos-3d/splpd.glb', 199),  -- SPLPD
  ('0e812b36-4d45-49cc-9898-a163f020b43e', '/care/modelos-3d/splrow.glb', 139),  -- SPLROW
  ('eb554174-555a-4843-a539-6ea73d52c8a3', '/care/modelos-3d/splsp.glb', 135)  -- SPLSP
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
