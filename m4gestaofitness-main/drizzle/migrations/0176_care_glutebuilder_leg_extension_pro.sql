-- 0176 — Care: GluteBuilder Leg Extension Pro (GLE), máquina nova do glute-builder.com (08/12/2026).
-- Pedido do Gustavo (08/12): «pode incluir ela e publicar». O site publicou a máquina em 07/12/2026, depois do catálogo da 0133 (29/11).
-- Fonte: glute-builder.com/products/leg-extension-pro (lida pelo Chrome em 08/12: products.json + «Specifications» + «Main features»).
-- Anilheiro: pino de anilha atrás, alavanca com correia de Kevlar até o braço da perna; encosto reclinado; cinto de quadril.
-- Sem 3D: não há modelo na biblioteca Precor do ECDESIGN (nem no site). Fica sem modelo, nunca com o de outra marca.
-- Foto: oficial do site (GLE-Render01), /care/fotos/glb-lep.webp (677 px). id = md5('glb:lep')::uuid, mesmo padrão da 0133.
-- Ficha técnica: família ext_reclinada_anilhas (a mesma da Matrix MG-PL73), mesmo formato da 0148/0150.
-- Reversível: delete from public.care_products where id = md5('glb:lep')::uuid;  (specs e grupos caem em cascata)
set search_path = public, extensions;

with v as (select md5('glb:lep')::uuid as id)
, ins as (
insert into public.care_products (id, name, label_name, secondary_name, sector, brand_id, model_id, photo_url, photo_url_origem,
  electric, load_type, notes, manufacturer_code, manufacturer_url, selection_system_id, is_conjugated,
  length_cm, width_cm, height_cm, tem_guias, estacoes, model_3d_url, model_3d_source, approved_at)
select v.id, 'Cadeira Extensora (Reclinada)', null, 'Leg Extension Pro', 'musculacao', b.id, m.id,
  '/care/fotos/glb-lep.webp',
  'https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render01_a22eb60c-9cc4-495d-82ba-0fbaa5f13292.jpg',
  false, 'anilheiro',
  'Carga máxima: 150 kg; carga inicial: 13 kg. Resistência maior com o joelho dobrado, diminuindo até a extensão completa (transmissão por correia de Kevlar). Encosto reclinado e cinto de quadril. Sem modelo 3D na biblioteca. Fonte: glute-builder.com (distribuição Precor), 08/12/2026.',
  'GLE', 'https://glute-builder.com/products/leg-extension-pro', null, false,
  184, 125, 115, null, 1, null, null, now()
from v
join public.care_brands b on b.name = 'GluteBuilder' and b.sector = 'musculacao'
join public.care_models m on m.brand_id = b.id and m.name = 'Plate Loaded'
on conflict (id) do nothing returning id)
insert into public.care_product_muscle_groups (product_id, muscle_group_id)
select ins.id, g.id from ins join public.care_muscle_groups g on g.name in ('Pernas', 'Quadríceps')
on conflict do nothing;

insert into public.care_product_specs (product_id, familia, exercicio, tipo_equip, bracos, carga, campos, documentos, nome_sugerido, conferencia, pendencia, observacoes)
select md5('glb:lep')::uuid, 'ext_reclinada_anilhas', 'extensora_reclinada', 'maquina_anilheiro', 'ligadas', 'anilhas',
'{"exercicio": {"valor": "extensora_reclinada", "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "Reclining Backrest for Greater Quadriceps Stretch"},
  "tipo_equip": {"valor": "maquina_anilheiro", "status": "imagem", "fonte": "https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render02_004c5438-8a33-4f85-9cc5-2fef21a050fb.jpg", "trecho": "Observado: pino de anilha na alavanca traseira; sem pilha."},
  "pernas": {"valor": "ligadas", "status": "imagem", "fonte": "https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render04_6eeb10eb-532f-42c1-b1ad-fa823563d88b.jpg", "trecho": "Observado: um único rolo de tíbia para as duas pernas."},
  "eixo": {"valor": "central", "status": "imagem", "fonte": "https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render04_6eeb10eb-532f-42c1-b1ad-fa823563d88b.jpg", "trecho": "foto: rolo pendurado numa haste central regulável à frente do assento; texto: \"A central adjustment mechanism and reinforced, double-welded through-tube construction\""},
  "um_lado_por_vez": {"valor": null, "status": "nao_encontrado", "fonte": null, "trecho": null},
  "carga_max_kg": {"valor": {"kg": 150, "lb": 330, "tipo": "carga máxima"}, "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "Max lift load capacity 330 lb (150 kg)"},
  "opcoes_pilha": {"valor": "n/a (anilhas)", "status": "imagem", "fonte": "https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render02_004c5438-8a33-4f85-9cc5-2fef21a050fb.jpg", "trecho": "Observado: pino de anilha; sem pilha."},
  "incremento_kg": {"valor": null, "status": "nao_encontrado", "fonte": null, "trecho": null},
  "relacao_carga": {"valor": "carga inicial 13 kg (29 lb); resistência máxima com o joelho dobrado, diminuindo até a extensão completa", "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "maximum resistance in the stretched position, decreasing smoothly toward full knee extension"},
  "pinos_anilha": {"valor": "1 pino de carga na alavanca traseira", "status": "imagem", "fonte": "https://cdn.shopify.com/s/files/1/0613/7639/7550/files/GLE-Render01_a22eb60c-9cc4-495d-82ba-0fbaa5f13292.jpg", "trecho": "Observado: um pino de anilha na ponta da alavanca, atrás da máquina."},
  "ajustes": {"valor": "rolo de tíbia por haste central regulável; encosto reclinado; cinto de quadril", "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "Integrated Seatbelt for Maximum Stability"},
  "medidas_cm": {"valor": {"C": 184, "L": 125, "A": 115}, "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "Dimensions 73 x 49 x 45 in (184 x 125 x 115 cm)"},
  "peso_maquina_kg": {"valor": null, "status": "nao_encontrado", "fonte": null, "trecho": null},
  "usuario_max_kg": {"valor": null, "status": "nao_encontrado", "fonte": null, "trecho": null},
  "garantia": {"valor": null, "status": "nao_encontrado", "fonte": null, "trecho": null},
  "situacao": {"valor": "vendida", "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "ORDER NOW"},
  "diferenciais": {"valor": "maior amplitude de flexão do joelho; correia de Kevlar com baixa inércia; encosto reclinado alonga o reto femoral; cinto de quadril", "status": "oficial", "fonte": "https://glute-builder.com/products/leg-extension-pro", "trecho": "The greatest range of motion on the market."}}'::jsonb,
'["https://glute-builder.com/products/leg-extension-pro"]'::jsonb,
null, 'pendente', null, 'Máquina lançada no site em 07/12/2026. Sem 2º pesquisador (máquina única).'
where exists (select 1 from public.care_products where id = md5('glb:lep')::uuid)
on conflict (product_id) do nothing;
