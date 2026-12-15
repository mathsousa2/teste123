-- 0177 — Care: GluteBuilder Selectorized Glute Squat (SGS), máquina nova do glute-builder.com (08/12/2026).
-- Pedido do Gustavo (08/12): «pode incluir e publicar». O site publicou a máquina em 01/12/2026, depois do catálogo da 0133 (29/11).
-- Fonte: glute-builder.com/products/selectorized-glute-squat (lida pelo Chrome em 08/12: products.json + «Specifications» + «Main features»).
-- Bateria com pino seletor; quatro barras (four-bar linkage), ombreiras paralelas ao chão, plataforma em 3 ângulos.
-- Sem 3D: não há modelo na biblioteca Precor do ECDESIGN. Fica sem modelo, nunca com o de outra marca.
-- Foto: oficial do site (SGS-Render-01), /care/fotos/glb-sgs.webp (677 px). id = md5('glb:sgs')::uuid, padrão da 0133.
-- Ficha: família lp_agachamento_linear (a mesma da Glute Squat de anilhas GPL0627; família = movimento), carga bateria.
-- Reversível: delete from public.care_products where id = md5('glb:sgs')::uuid;  (ficha e grupos caem em cascata)
set search_path = public, extensions;

with v as (select md5('glb:sgs')::uuid as id)
, ins as (
insert into public.care_products (id, name, label_name, secondary_name, sector, brand_id, model_id, photo_url, photo_url_origem,
  electric, load_type, notes, manufacturer_code, manufacturer_url, selection_system_id, is_conjugated,
  length_cm, width_cm, height_cm, tem_guias, estacoes, model_3d_url, model_3d_source, approved_at)
select v.id, 'Agachamento Glúteo', null, 'Selectorized Glute Squat', 'musculacao', b.id, m.id,
  '/care/fotos/glb-sgs.webp',
  'https://cdn.shopify.com/s/files/1/0613/7639/7550/files/SGS-Render-01_7b59b612-d288-493c-abcf-29fa0671c2e3.jpg',
  false, 'bateria',
  'Peso do equipamento: 397 kg. Peso máximo do usuário: 150 kg. Carga máxima: 127 kg; carga inicial: 7 kg. Quatro barras (trajetória quase linear), resistência crescente para o alto, ombreiras sempre paralelas ao chão, plataforma em 3 ângulos. Agachamento com foco em glúteo ou quadríceps, unilateral, avanço, good morning e step up. Sem modelo 3D na biblioteca. Fonte: glute-builder.com (distribuição Precor), 08/12/2026.',
  'SGS', 'https://glute-builder.com/products/selectorized-glute-squat', b.default_selection_system_id, false,
  192, 115, 145, true, 1, null, null, now()
from v
join public.care_brands b on b.name = 'GluteBuilder' and b.sector = 'musculacao'
join public.care_models m on m.brand_id = b.id and m.name = 'Selectorized'
on conflict (id) do nothing returning id)
insert into public.care_product_muscle_groups (product_id, muscle_group_id)
select ins.id, g.id from ins join public.care_muscle_groups g on g.name in ('Pernas', 'Quadríceps', 'Glúteos')
on conflict do nothing;

insert into public.care_product_specs (product_id, familia, bracos, carga, campos, documentos, conferencia, pendencia, observacoes)
select md5('glb:sgs')::uuid, 'lp_agachamento_linear', 'ligados', 'bateria',
'{"area_uso": {"fonte": null, "valor": null, "status": "nao_encontrado", "trecho": null},
  "garantia": {"fonte": "https://glute-builder.com/pages/warranty-policy-1", "valor": "estrutura e soldas 10 anos; pintura/estofado/ajustes 1 ano (texto da política fala em uso doméstico)", "status": "oficial", "trecho": "GLUTEBUILDER frame and welded seams: 10-year limited warranty ... Generally, our Product warranties apply to Products used in a home setting"},
  "medidas_cm": {"fonte": "https://glute-builder.com/products/selectorized-glute-squat", "valor": {"bruto": "76 x 45 x 57 in. (192 x 115 x 145 cm)", "valores_cm": [192, 115, 145], "ordem_fonte": "não declarada pela fonte"}, "status": "oficial", "trecho": "Dimensions 76 x 45 x 57 in. (192 x 115 x 145 cm)"},
  "carga_max_kg": {"fonte": "https://glute-builder.com/products/selectorized-glute-squat", "valor": 127, "status": "oficial", "trecho": "Max lift load capacity 280 lb (127 kg)"},
  "opcoes_bateria": {"fonte": null, "valor": null, "status": "nao_encontrado", "trecho": "o site informa só a carga máxima (127 kg)"},
  "usuario_max_kg": {"fonte": "https://glute-builder.com/products/selectorized-glute-squat", "valor": 150, "status": "oficial", "trecho": "Max user weight 330 lb (150 kg)"},
  "peso_maquina_kg": {"fonte": "https://glute-builder.com/products/selectorized-glute-squat", "valor": 397, "status": "oficial", "trecho": "Product weight 875 lb (397 kg)"},
  "mecanismo_especial": {"fonte": "https://glute-builder.com/products/selectorized-glute-squat", "valor": "quatro barras (trajetória quase linear); carga inicial 7 kg; resistência crescente para o alto; ombreiras paralelas ao chão; plataforma em 3 ângulos com mola a gás", "status": "oficial", "trecho": "the four-bar linkage produces a more linear, natural movement path"}}'::jsonb,
'["https://glute-builder.com/products/selectorized-glute-squat"]'::jsonb,
'pendente', null, 'Máquina lançada no site em 01/12/2026; versão de bateria da Glute Squat (GPL0627). Sem 2º pesquisador.'
where exists (select 1 from public.care_products where id = md5('glb:sgs')::uuid)
on conflict (product_id) do nothing;
