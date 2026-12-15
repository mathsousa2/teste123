-- Vínculo do catálogo do Care com os modelos 3D oficiais da Movement (19/10/2026), enviados pela
-- própria Movement em .skp («[MOVEMENT] Arquivos 3D - Extensão SKP», 164 arquivos). Convertidos para .glb
-- com o SDK do SketchUp (geometria, cor em escala linear, texturas/adesivos com UV e brilho por material),
-- comprimidos com glTF-Transform (meshopt + quantização + WebP 1024 px, 2 GB → 104 MB) e embarcados em /care/modelos-3d/mv-*.glb.
-- 129 produtos, casados um a um pelo nome, pela linha, pela foto do cadastro × imagem do 3D e
-- pelas medidas (105 a menos de 15 cm do comprimento/largura do cadastro). Planilha:
-- ~/Downloads/m4-layout/docs/vinculo-movement-glb.csv. Variantes que só mudam o console (Aria ×7,
-- X ×3, LX160/160i, Aria Climber LED/Touch) usam o mesmo arquivo. Cycle Tour veio 2,24× maior no
-- arquivo e foi reduzido para o comprimento do cadastro. Altura = a do 3D, em cm.
-- Só preenche onde está vazio — não sobrescreve 3D nem altura já cadastrados, e não mexe em
-- comprimento/largura (a ficha avisa quando o 3D difere e oferece «Usar medidas do 3D»).
-- Fora, de propósito: Air Bike (o cadastro é a G2; o arquivo é a G3), Wire Cross Smith Rack (o .3ds
-- veio desmontado) e os que não vieram no pacote (T300, T300i, TourS, Power Hill, Bionic, W2, W4,
-- Crucifixo Inclinado, RT 250 iLED).
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where model_3d_url like '/care/modelos-3d/mv-%';
with v(id, url, altura) as (values
  ('b75e22ba-8c8a-4f0d-b3ab-2ac503a2258f', '/care/modelos-3d/mv-linha-300-r300-connect.glb', 110), -- R300 Connect
  ('dca928ce-5ba2-4bba-99ba-c10fb4ed5f90', '/care/modelos-3d/mv-linha-300-u300-connect.glb', 133), -- U300 Connect
  ('a021c1e0-de1f-4329-90cb-64f7f2273976', '/care/modelos-3d/mv-linha-300-e300-connect.glb', 166), -- E300 Connect
  ('2e915860-f055-4c3c-baf8-6a01afdd6950', '/care/modelos-3d/mv-aria-climber.glb', 231), -- Aria Climber LED
  ('03f820a7-996e-4009-8eae-e37677e44b99', '/care/modelos-3d/mv-aria-climber.glb', 231), -- Aria Climber Touch
  ('1fa54f6b-e77b-47ba-aeba-5faa993e1ab5', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria iLED 3.0
  ('b22ebf22-ab44-455e-8df0-7653abb0cd96', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria iTFT 3.0
  ('ee501e3c-ddfa-4e2a-a4fe-4733d8a0c878', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria iTFT 4.6
  ('2dd3b60a-2617-4515-935b-3721fddc9e77', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria iTouch 3.0
  ('39636842-1f25-46c5-90ed-ed7149f771e2', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria iTouch 4.6
  ('ed116893-112a-4db4-80eb-deabe5e4556e', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria LED 3.0
  ('5e4b7ff0-60bb-44fe-974e-86042a18272b', '/care/modelos-3d/mv-aria-esteira.glb', 157), -- Aria TFT 3.0
  ('1e1808b9-7358-4207-bfed-b86dcd7092e5', '/care/modelos-3d/mv-axis-lc-adutor-abdutor.glb', 146), -- Axis LC Adutora/Abdutora
  ('f83bf8e1-63f1-45e9-8eaf-a5ccb8ea2378', '/care/modelos-3d/mv-axis-lc-adjustable-bench.glb', 48), -- Axis LC Banco Ajustável
  ('a5e2967e-206c-44a3-902b-1acba342c870', '/care/modelos-3d/mv-axis-lc-extensora-flexora.glb', 146), -- Axis LC Extensora/Flexora
  ('9551df3c-2a93-429c-8950-b4ef094b75a5', '/care/modelos-3d/mv-axis-lc-leg-press-45.glb', 135), -- Axis LC Leg Press 45
  ('a6cbe7dc-9bca-4537-ad3e-a307a0481cae', '/care/modelos-3d/mv-axis-lc-leg-press.glb', 146), -- Axis LC Leg Press Sentado
  ('1b24e333-7e63-4014-ae29-7011ab2efc0d', '/care/modelos-3d/mv-axis-lc-puxada-alta-baixa.glb', 222), -- Axis LC Puxada/Remada
  ('f43ac155-6179-4273-aacf-4c630f323cc5', '/care/modelos-3d/mv-axis-lc-pec-fly.glb', 206), -- Axis LC Voador/Dorsal
  ('76720c85-7ac0-491e-9a66-8ae76c04ef19', '/care/modelos-3d/mv-bolt-banco-supino-ajustavel.glb', 143), -- Bolt Banco Ajustável
  ('421fcb4c-ccf2-436b-a44c-d8d71b354e1f', '/care/modelos-3d/mv-bolt-banco-supino-inclinado.glb', 140), -- Bolt Banco Inclinado
  ('90fa9625-ae5c-4030-a5c9-0739e4dec3ac', '/care/modelos-3d/mv-bolt-banco-supino-reto.glb', 124), -- Bolt Banco Reto
  ('2ee428a2-6eed-40b1-abaa-9224230ee24a', '/care/modelos-3d/mv-bolt-hack-machine.glb', 149), -- Bolt Hack
  ('408a012d-3bd4-4352-baed-e51ed1df756a', '/care/modelos-3d/mv-bolt-leg-press-45.glb', 162), -- Bolt Leg Press 45
  ('d3cd870a-388f-463f-b749-2e1c0c615d3d', '/care/modelos-3d/mv-cycle-tour.glb', 128), -- Cycle Tour
  ('2c84d11f-fa67-4120-8fa4-abe3195af04c', '/care/modelos-3d/mv-fw-banco-90.glb', 89), -- PL Banco 90
  ('1594a768-6550-4e62-b7ba-193f04b5faa9', '/care/modelos-3d/mv-fw-banco-abdominal.glb', 57), -- PL Banco Abdominal
  ('0e8c94af-f4d2-4e01-adaf-410fbc401e9a', '/care/modelos-3d/mv-fw-banco-biceps.glb', 86), -- PL Banco Bíceps
  ('10336061-ecc7-43b1-9939-5175b2604e8e', '/care/modelos-3d/mv-fw-banco-lombar.glb', 86), -- PL Banco Lombar
  ('5ce6f503-04d0-4e43-877c-b958ac00340f', '/care/modelos-3d/mv-fw-banco-panturrilha.glb', 88), -- PL Banco Panturrilha
  ('8a9995bc-2091-4a17-bfdc-4a6461975003', '/care/modelos-3d/mv-fw-banco-regulavel.glb', 41), -- PL Banco Regulável
  ('1848dc98-6b0e-4256-8a25-0c7485c94c4d', '/care/modelos-3d/mv-fw-banco-reto.glb', 41), -- PL Banco Reto
  ('67384b3d-8fe0-4f8c-8006-df957f061e31', '/care/modelos-3d/mv-fw-banco-romano.glb', 84), -- PL Banco Romano
  ('3a0d9334-d71a-49d0-9457-e4d2b5e38084', '/care/modelos-3d/mv-fw-paralelas-graviton.glb', 208), -- PL Graviton Livre
  ('c53faec5-8f65-4a5a-9797-1cfe3f799044', '/care/modelos-3d/mv-fw-prancha-abdominal.glb', 89), -- PL Prancha Abdominal
  ('4500ff4b-711a-4143-b0ae-7eadda363fb2', '/care/modelos-3d/mv-fw-suporte-agachamento.glb', 147), -- PL Suporte Agachamento
  ('f40666e8-fe75-4506-843e-b4c38935218f', '/care/modelos-3d/mv-lx-g4-bike-lxr-g4.glb', 123), -- LXR
  ('87286d48-c88c-470b-82b2-48ffd4dd0d90', '/care/modelos-3d/mv-lx-g4-bike-lxu-g4.glb', 141), -- LXU
  ('2242871d-7eaf-4309-95d5-2a383ef4e816', '/care/modelos-3d/mv-lx-g4-eliptico-lxe-g4.glb', 166), -- LXE
  ('1e2a5aee-5663-4612-b7ee-c4c4eba992ca', '/care/modelos-3d/mv-lx-g4-esteira-lx-150-g4.glb', 142), -- LX150
  ('8ded7fc9-1cca-426b-88d1-910af67b47c1', '/care/modelos-3d/mv-lx-g4-esteira-lx-160-g4.glb', 144), -- LX160
  ('8aab5fe4-1a55-4a6e-a7e1-c61385ff5cd7', '/care/modelos-3d/mv-lx-g4-esteira-lx-160-g4.glb', 144), -- LX160i
  ('edc64088-492b-488f-849d-24c86f26dd24', '/care/modelos-3d/mv-new-idea-abdominal.glb', 155), -- NI Abdominal
  ('7323b05c-fd4d-440a-9e16-913338c9c009', '/care/modelos-3d/mv-new-idea-abdutor.glb', 153), -- NI Abdutora
  ('5674ef77-9a22-43ac-acd7-9272550c40a5', '/care/modelos-3d/mv-new-idea-adutor.glb', 153), -- NI Adutora
  ('8edcd2ec-c0ce-4f10-8281-43aa31c8d443', '/care/modelos-3d/mv-new-idea-abdutor-adutor.glb', 153), -- NI Adutora/Abdutora
  ('cbb8fae6-0e6e-4469-9a4e-08451858b1e5', '/care/modelos-3d/mv-new-idea-extensora.glb', 153), -- NI Extensora
  ('af5f6064-6dcc-4b14-b746-25fd8d9e869a', '/care/modelos-3d/mv-new-idea-flexora.glb', 153), -- NI Cadeira Flexora
  ('a3d248b0-6521-4209-8435-3a83cb0dddc7', '/care/modelos-3d/mv-new-idea-shoulder.glb', 153), -- NI Ombro
  ('9ee75282-eebc-4b19-9f40-627a18c61c4c', '/care/modelos-3d/mv-new-idea-extensora-flexora.glb', 153), -- NI Extensora/Flexora
  ('510cd719-b109-4182-8a3e-a1363236ed76', '/care/modelos-3d/mv-new-idea-gluteo.glb', 153), -- NI Glúteo
  ('e7dc1e99-a4a6-4197-b960-0c9ab0fb0a05', '/care/modelos-3d/mv-new-idea-leg-press.glb', 153), -- NI Leg Press Sentado
  ('529a973c-28c1-4170-8f11-2dd518a1ef3d', '/care/modelos-3d/mv-new-idea-dorsal.glb', 153), -- NI Lombar (DORSAL
  ('8239b274-b63e-4af9-8871-726cef62f3eb', '/care/modelos-3d/mv-new-idea-flexora-deitada.glb', 153), -- NI Mesa Flexora
  ('6cd9e237-5501-4667-961b-1af8ceb6f2c3', '/care/modelos-3d/mv-new-idea-puxada-guiada.glb', 189), -- NI Puxada Alta (GUIADA
  ('d0c76eb7-7502-4a95-a0c7-76e06bfacede', '/care/modelos-3d/mv-new-idea-puxada-alta-baixa.glb', 223), -- NI Puxada/Remada
  ('d973250e-58f6-4c84-878e-4fa10d77e0a8', '/care/modelos-3d/mv-new-idea-remada.glb', 154), -- NI Remada
  ('6418ded8-2854-42d1-a0b6-0af4f84a17b5', '/care/modelos-3d/mv-new-idea-biceps.glb', 153), -- NI Bíceps
  ('56546f8f-933a-45b1-8e79-f7353a4c8d3b', '/care/modelos-3d/mv-new-idea-supino.glb', 153), -- NI Supino
  ('c3c64260-e8e5-47e6-8ec4-c3066311f2de', '/care/modelos-3d/mv-new-idea-triceps-press.glb', 153), -- NI Tríceps
  ('d7b47fd2-8a74-4196-99da-d37f9338dc7d', '/care/modelos-3d/mv-new-idea-pec-fly-rear-deltoid-aberto.glb', 209), -- NI Voador/Dorsal (aberto
  ('d4ec5cc7-9e42-4f77-862c-fe2fbfdd6208', '/care/modelos-3d/mv-next-selectorized-abdominal.glb', 146), -- Next Abdominal
  ('a7722049-04b5-43e1-acee-d9f1aef49f5d', '/care/modelos-3d/mv-next-selectorized-abdutor.glb', 146), -- Next Abdutora
  ('7fe59898-e02a-45d4-aa06-d29bd921e438', '/care/modelos-3d/mv-next-selectorized-adutor.glb', 146), -- Next Adutora
  ('c7969c15-097e-4f81-99f3-7154bc63c1d1', '/care/modelos-3d/mv-next-selectorized-extensora.glb', 146), -- Next Extensora
  ('5a1250f4-df7e-4576-9207-a29019b934ea', '/care/modelos-3d/mv-next-selectorized-flexora.glb', 146), -- Next Cadeira Flexora
  ('862822e7-dfea-4e30-9a04-2d3f6fcd5553', '/care/modelos-3d/mv-next-selectorized-shoulder.glb', 146), -- Next Ombro
  ('557fab34-fadb-44af-a804-7f81cedee7c1', '/care/modelos-3d/mv-next-selectorized-glute.glb', 146), -- Next Glúteo
  ('fe99830b-01e3-40a2-af61-630ada372c3e', '/care/modelos-3d/mv-next-selectorized-legpress.glb', 146), -- Next Leg Press Sentado
  ('e66e50ba-d5a8-40f8-8b08-ea2ddb3e12e0', '/care/modelos-3d/mv-next-selectorized-back-extension.glb', 146), -- Next Lombar
  ('d7377624-945e-4c69-a9fd-65d118590bed', '/care/modelos-3d/mv-next-selectorized-flexora-deitada.glb', 146), -- Next Mesa Flexora
  ('5ddaacf0-1371-4693-8d75-2301dff3df77', '/care/modelos-3d/mv-next-selectorized-calf-extension.glb', 146), -- Next Panturrilha
  ('6cc1b9b5-2b10-4b32-bfc6-a919d630e773', '/care/modelos-3d/mv-next-selectorized-pulldown.glb', 195), -- Next Puxada Alta
  ('1178dd8f-2b91-4d4d-81ff-677d9a1f8ece', '/care/modelos-3d/mv-next-selectorized-row.glb', 146), -- Next Remada
  ('0bb793a2-13a2-410c-90ec-b6d217eb7cdc', '/care/modelos-3d/mv-next-selectorized-biceps.glb', 146), -- Next Bíceps
  ('6528c6c1-7141-49f6-a59d-99f1b2381bdc', '/care/modelos-3d/mv-next-selectorized-chest-press.glb', 146), -- Next Supino
  ('79243e40-38ab-4ff5-957d-1a5c3fc4441f', '/care/modelos-3d/mv-next-selectorized-triceps.glb', 146), -- Next Tríceps
  ('47c76836-a3ae-4bf4-8fcf-dfbb0824cfec', '/care/modelos-3d/mv-next-selectorized-pec-fly-rear-deltoid.glb', 199), -- Next Voador
  ('5e5ce2aa-b85d-4ebf-9c42-f6f4a6b92706', '/care/modelos-3d/mv-next-articulados-seated-leg-extension.glb', 117), -- Next Extensora c/ Anilhas
  ('3356b23b-126d-4e2d-a40d-d86ec0b91aac', '/care/modelos-3d/mv-next-articulados-decline-chest-press.glb', 172), -- Next Supino Declinado
  ('46f1ca15-fe0b-4af2-8f20-76222521a2b6', '/care/modelos-3d/mv-next-articulados-low-row.glb', 139), -- Next Remada Baixa
  ('65e05910-2523-4822-8176-04f980cc2ec6', '/care/modelos-3d/mv-next-articulados-incline-chest-press.glb', 189), -- Next Supino Inclinado
  ('75e0a0ee-663d-4d36-b1f5-65055bc28132', '/care/modelos-3d/mv-next-articulados-kneeling-leg-curl.glb', 133), -- Next Flexora em Pé
  ('6cce61bc-1d45-430c-a46b-5147f06c16d2', '/care/modelos-3d/mv-next-articulados-high-row.glb', 192), -- Next Remada Alta
  ('cf75d568-de51-49c5-9db7-17a5578bfed7', '/care/modelos-3d/mv-next-articulados-squat-lunge.glb', 81), -- Next Squat Lunge
  ('29e3506a-0908-426a-8d11-fc218ab6967f', '/care/modelos-3d/mv-next-articulados-horizontal-chest-press.glb', 103), -- Next Supino Horizontal
  ('2277a9f0-ee38-4afe-b351-809522d43944', '/care/modelos-3d/mv-next-articulados-seated-shoulder.glb', 132), -- Next Ombro Sentado
  ('54b866bc-f27e-4442-ab85-b5d926d28374', '/care/modelos-3d/mv-next-articulados-belt-squat.glb', 151), -- Next Belt Squat
  ('f1ec7956-92e2-4f1d-a8d7-9fc462751ae5', '/care/modelos-3d/mv-next-articulados-hip-thrust-guided.glb', 124), -- Next Hip Thrust Guiada
  ('ab4c0c52-e5b1-4dd1-b582-be6edac7a12a', '/care/modelos-3d/mv-next-articulados-power-squat.glb', 148), -- Next Power Squat
  ('378d5ad3-163c-46f2-83e4-887bae129ce6', '/care/modelos-3d/mv-next-articulados-seated-lateral-raise.glb', 107), -- Next Elevação Lateral
  ('270f1521-64a6-4f8f-86a1-5c9eaecc6c20', '/care/modelos-3d/mv-next-articulados-seated-multipress.glb', 131), -- Next Multipress
  ('0e9df029-122d-412d-8c35-0e18971d32dc', '/care/modelos-3d/mv-next-articulados-standing-abductor.glb', 157), -- Next Abdutor em Pé
  ('2b1d48c8-ec30-4f5c-95fc-e4a4dcb8bfdb', '/care/modelos-3d/mv-next-articulados-standing-kick-back.glb', 127), -- Next Kick Back
  ('b25ca403-eac6-45b4-9aff-109b0ed9ae9b', '/care/modelos-3d/mv-next-articulados-t-bar-row.glb', 124), -- Next T-Bar
  ('6f3f5dc9-2862-4d78-b066-ee513f0b12a2', '/care/modelos-3d/mv-next-benches-banco-abdominal.glb', 95), -- Next Banco Abdominal
  ('67c04e97-0cd2-4d4d-a5eb-7a7e976b52d0', '/care/modelos-3d/mv-next-benches-banco-ajustavel.glb', 104), -- Next Banco Ajustável
  ('43011376-b2ab-45a4-aae0-22770a67ac99', '/care/modelos-3d/mv-next-benches-banco-biceps.glb', 96), -- Next Banco Bíceps
  ('652d7ad9-d3ca-4780-9f3c-d5d019badb87', '/care/modelos-3d/mv-next-benches-banco-extensor-de-costas.glb', 81), -- Next Banco Lombar
  ('9f7d561c-64e8-45db-9f93-36e8e622485c', '/care/modelos-3d/mv-next-benches-banco-leg-rise.glb', 166), -- Next Barras Paralelas (Leg Rise
  ('c64d6034-40d6-4e20-b4c9-cc1608609e75', '/care/modelos-3d/mv-next-benches-banco-panturrilha.glb', 94), -- Next Banco Panturrilha
  ('4211e306-21a6-444e-8660-5137c245ee6b', '/care/modelos-3d/mv-next-benches-banco-pelvico.glb', 124), -- Next Elevação Pélvica
  ('ebf2bf46-6be1-43d5-954c-fa37e99b5a17', '/care/modelos-3d/mv-next-benches-banco-reto.glb', 43), -- Next Banco Reto
  ('e119d0fe-8ff2-4f65-85a8-1f829d623472', '/care/modelos-3d/mv-next-benches-banco-supino-declinado.glb', 126), -- Next Banco Supino Declinado
  ('8e453d2a-02da-4b82-a4d2-3b44a54b1c8a', '/care/modelos-3d/mv-next-benches-banco-supino-inclinado.glb', 140), -- Next Banco Supino Inclinado
  ('b47a1ee5-743b-4614-8c5b-293105787a0c', '/care/modelos-3d/mv-next-benches-banco-supino-reto.glb', 124), -- Next Banco Supino Reto
  ('a69dec97-a703-44ab-8b16-f452ca4e1395', '/care/modelos-3d/mv-next-benches-banco-utility.glb', 92), -- Next Banco 90 (Utility
  ('b1b95cdb-dee1-411a-be80-3ddd9df7d904', '/care/modelos-3d/mv-next-cables-cross-45.glb', 238), -- Next Cross 45
  ('12ea9c21-0c46-4fb4-9276-1bb447d7e0b4', '/care/modelos-3d/mv-next-cables-crossover.glb', 238), -- Next Crossover
  ('9266b86a-f64d-44e6-97f1-e2f583a16f68', '/care/modelos-3d/mv-next-cables-graviton.glb', 234), -- Next Graviton
  ('57c2a687-efdd-45ef-9df5-30d6321b0c99', '/care/modelos-3d/mv-next-cables-multi-cable.glb', 236), -- Next Multi Cable
  ('f62d7830-1b5c-440c-9bde-cdd72e0f01ec', '/care/modelos-3d/mv-next-cables-multiestacao.glb', 237), -- Next Multiestação
  ('4b3e3a10-1df5-4c71-84f8-642a6e30b0b0', '/care/modelos-3d/mv-next-cables-puxada-alta.glb', 237), -- Next Estação Puxada Alta
  ('4f98953d-1736-4de0-8999-6e88d93bb8fb', '/care/modelos-3d/mv-next-plate-loaded-legpress-45.glb', 148), -- Next Leg Press 45
  ('64a87509-a7f6-43cd-887e-8f1c9a413608', '/care/modelos-3d/mv-next-plate-loaded-smith-machine.glb', 228), -- Next Smith
  ('997dab72-83fe-43d3-ad7a-e9cb26ef0f68', '/care/modelos-3d/mv-next-plate-loaded-squat-machine.glb', 185), -- Next Squat Machine
  ('53299516-1839-4386-a2b8-6edf4cd0882f', '/care/modelos-3d/mv-next-plate-loaded-squat-rack.glb', 197), -- Next Squat Rack
  ('f2236b0d-2275-4a19-b80d-ab67159b98f6', '/care/modelos-3d/mv-rock-airrower.glb', 108), -- Rock Airrower
  ('5a352989-da69-4d77-a655-e89b1f37eadc', '/care/modelos-3d/mv-rt-cardio-g3-bike-rtr.glb', 122), -- RTR
  ('0b718696-229e-479d-88e7-a485f9a0f36b', '/care/modelos-3d/mv-rt-cardio-g3-bike-rtu.glb', 137), -- RTU
  ('0a11ba51-3e0a-4cdf-b36c-28c9f3f2b81e', '/care/modelos-3d/mv-rt-cardio-g3-eliptico-rte.glb', 166), -- RTE
  ('8ebae20d-1abe-410e-8a1a-fc38b47e4f5c', '/care/modelos-3d/mv-rt-cardio-g3-eliptico-rts.glb', 167), -- RTS
  ('79009c8a-501b-40ea-85c0-3099fd36d522', '/care/modelos-3d/mv-up-up-run.glb', 160), -- Up Run
  ('d7b7a123-38e5-4ab4-8e5e-e103a59d1697', '/care/modelos-3d/mv-up-up-run-plus.glb', 158), -- Up Run+
  ('ade2ba94-d107-41c5-b975-d5c5e8c0ad84', '/care/modelos-3d/mv-w-w9.glb', 224), -- W9
  ('36a30013-15c3-442a-a88a-fe9a07895423', '/care/modelos-3d/mv-wire-wire-cross.glb', 232), -- Wire Cross
  ('76d0d896-3269-4bda-89b5-4906a8cb2a13', '/care/modelos-3d/mv-x-esteira-x.glb', 159), -- X 3.0i
  ('1ff667d2-aacc-4344-9bfb-125aed76abdc', '/care/modelos-3d/mv-x-esteira-x.glb', 159), -- X 4.6 TSI+
  ('b91e62c0-9473-486e-8bae-2f96299efab1', '/care/modelos-3d/mv-x-esteira-x.glb', 159) -- X 4.6i
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
