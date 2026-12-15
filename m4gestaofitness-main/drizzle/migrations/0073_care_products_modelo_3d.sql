-- Modelo 3D no catálogo do Care (18/10/2026): cada produto pode ter um arquivo .glb da máquina,
-- a origem dele e a altura (que o Care não tinha). Os oficiais da Life Fitness / Hammer Strength
-- (casados pelo código do fabricante) vão no próprio site, em /care/modelos-3d/<arquivo>.glb; os
-- enviados pela ficha vão para o balde care-modelos-3d. Só acrescenta — nada do que existe muda.
-- Reversível: drop das 3 colunas, das 4 policies e do balde.
alter table public.care_products
  add column if not exists model_3d_url text,
  add column if not exists model_3d_source text
    check (model_3d_source in ('oficial', 'ia', 'modelado', 'generico')),
  add column if not exists height_cm numeric check (height_cm is null or (height_cm > 0 and height_cm < 600));

comment on column public.care_products.model_3d_url is
  'Modelo 3D (.glb): caminho do site começando com / (oficiais embarcados) ou caminho no balde care-modelos-3d.';
comment on column public.care_products.model_3d_source is 'De onde veio o 3D: oficial | ia | modelado | generico.';
comment on column public.care_products.height_cm is 'Altura da máquina em cm (medida do 3D ou do fabricante).';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('care-modelos-3d', 'care-modelos-3d', false, 52428800,
        array['model/gltf-binary', 'model/gltf+json', 'application/octet-stream'])
on conflict (id) do nothing;

-- Quem vê o catálogo vê o 3D; quem edita o catálogo envia, troca e remove.
create policy "care-modelos-3d read" on storage.objects
  for select to authenticated
  using (bucket_id = 'care-modelos-3d' and public.care_can_see_catalog(auth.uid()));
create policy "care-modelos-3d insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'care-modelos-3d' and public.care_can_edit_catalog(auth.uid()));
create policy "care-modelos-3d update" on storage.objects
  for update to authenticated
  using (bucket_id = 'care-modelos-3d' and public.care_can_edit_catalog(auth.uid()))
  with check (bucket_id = 'care-modelos-3d' and public.care_can_edit_catalog(auth.uid()));
create policy "care-modelos-3d delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'care-modelos-3d' and public.care_can_edit_catalog(auth.uid()));
