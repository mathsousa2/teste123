-- Modelo 3D oficial da linha Hammer Strength Select (19/10/2026): pacote «3D Hammer Strength Select Series
-- (Sketchup)» da biblioteca de layout da Life Fitness (go.lifefitness.com/biblioteca-de-layout), 22 .skp.
-- Convertidos com o SDK do SketchUp (skp2glb v2: cor linear, texturas com UV) e comprimidos com glTF-Transform
-- (meshopt + quantização + WebP), 8 MB, em /care/modelos-3d/hs-<código>.glb.
-- 21 produtos casados pelo código do fabricante e pelo nome (o 22º, HS-CP, já tinha 3D desde a 0074 e fica como
-- está). Conferidos: render × miniatura do próprio .skp × foto do cadastro (onde a foto é aberta), e as medidas:
-- 18 a menos de 15 cm do cadastro; Lat Pulldown (o 3D conta a barra), Fly/Ombro e Cadeira Flexora (alças) diferem.
-- Altura = a do 3D, em cm. Só preenche onde está vazio; não mexe em comprimento/largura.
-- Reversível: update public.care_products set model_3d_url = null, model_3d_source = null, height_cm = null
--             where id in (<os 21 ids abaixo>);
with v(id, url, altura) as (values
  ('908a5088-c1e7-4ccd-90f9-2e5dca7544d8', '/care/modelos-3d/hs-abc.glb', 139),
  ('1c6c15f3-ac14-435f-afbf-59f6c4f200c0', '/care/modelos-3d/hs-adc.glb', 220),
  ('454eaba6-fbca-488d-9745-83db1aecfe7f', '/care/modelos-3d/hs-bc.glb', 139),
  ('125d7686-4db4-4a43-9299-49e95df75b0b', '/care/modelos-3d/hs-be.glb', 139),
  ('e4935ebf-cd95-4f6f-bc31-688127fb8bb2', '/care/modelos-3d/hs-fly.glb', 204),
  ('a7d0fc91-d197-4deb-b82c-06c6a3ade9f1', '/care/modelos-3d/hs-fpd.glb', 186),
  ('bc253cc4-418d-45e8-b158-b8da8baaae4d', '/care/modelos-3d/hs-hab.glb', 139),
  ('ac1e4add-67ff-46cb-aa38-473efa3b3708', '/care/modelos-3d/hs-had.glb', 139),
  ('2c6feb5c-0b06-4c42-94ea-1b78e1c5b424', '/care/modelos-3d/hs-hc.glb', 140),
  ('9baeb0fa-1e43-4597-8624-4b6d8a02f947', '/care/modelos-3d/hs-hg.glb', 182),
  ('1a42ae85-6af2-4e5b-8fa4-d682cf4a8adc', '/care/modelos-3d/hs-lc.glb', 139),
  ('48086c07-cc87-4c39-8e63-803138e49d8a', '/care/modelos-3d/hs-le.glb', 161),
  ('e739d5a4-905d-4875-bda9-23315770ef13', '/care/modelos-3d/hs-lr.glb', 139),
  ('813e4c08-78db-4cee-b83e-22e6782e0aae', '/care/modelos-3d/hs-pd.glb', 226),
  ('a692c62a-f478-44ba-a745-95a5b32c464d', '/care/modelos-3d/hs-pec.glb', 204),
  ('038cf782-de1b-4965-8c40-139196d53ad3', '/care/modelos-3d/hs-rw.glb', 186),
  ('b2f2f285-f19e-431f-93da-eb6ebee7032a', '/care/modelos-3d/hs-sc.glb', 168),
  ('3a08d322-bd39-4075-8d00-bb9938dfd145', '/care/modelos-3d/hs-slc.glb', 161),
  ('7712144d-4c02-44cf-ab45-b66b3db5bd0b', '/care/modelos-3d/hs-slp.glb', 177),
  ('50e76281-1abc-44dd-b0ac-6f92e365d9b1', '/care/modelos-3d/hs-sp.glb', 161),
  ('ad3b024b-680a-437b-9eed-44727a2c64fb', '/care/modelos-3d/hs-te.glb', 144)
)
update public.care_products p
   set model_3d_url = v.url,
       model_3d_source = 'oficial',
       height_cm = coalesce(p.height_cm, v.altura)
  from v
 where p.id = v.id::uuid
   and p.model_3d_url is null;
