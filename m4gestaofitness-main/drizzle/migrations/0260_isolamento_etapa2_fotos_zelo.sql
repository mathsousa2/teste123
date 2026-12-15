-- 0260 · Isolamento etapa 2, parte 2f: fotos do Zelo (bucket care-photos). Antes, qualquer membro do Zelo (de
-- qualquer cliente) lia todas as fotos de máquina e de ocorrência, e a gestão de qualquer cliente trocava/apagava
-- qualquer uma. Agora a foto privada segue a UNIDADE da máquina (care_can_access_unit, que já confere o cliente):
--   machines/<id da máquina>/…  → a unidade da máquina;
--   demais pastas (occurrences, preventives, compras, …) → a unidade de quem CITA a foto (ocorrência, manutenção,
--   devolução, pedido de compra); sem citação ainda, só quem enviou.
-- Fotos de catálogo (products/produtos) e do BTS seguem como estavam. Quem enviou sempre vê a própria foto (pelo dono do arquivo ou pela pasta <tipo>/<id de quem enviou>/, porque o
-- campo owner está vazio nas fotos antigas).
-- Nada é apagado; só regras e uma função.

create or replace function public.care_foto_da_minha_unidade(_uid uuid, _nome text)
returns boolean language sql stable security definer set search_path = public as $$
  -- A foto pertence à unidade de quem a CITA: a máquina (pasta machines/<id> ou foto da máquina), a ocorrência,
  -- a manutenção/devolução (pela máquina) ou o pedido de compra (pela unidade). Sem citação: só quem enviou.
  select ((storage.foldername(_nome))[1] = 'machines' and exists (
            select 1 from public.care_machines m
             where m.id::text = (storage.foldername(_nome))[2] and public.care_can_access_unit(_uid, m.unit_id)))
      or exists (select 1 from public.care_machines m
                  where m.photo_url = _nome and public.care_can_access_unit(_uid, m.unit_id))
      or exists (select 1 from public.care_occurrences o join public.care_machines m on m.id = o.machine_id
                  where public.care_can_access_unit(_uid, m.unit_id)
                    and (o.photo_url = _nome or _nome = any(o.assessment_photos) or _nome = any(o.resolution_photos)
                         or _nome = any(o.part_request_photos) or _nome = any(o.part_purchase_photos)))
      or exists (select 1 from public.care_maintenance_events e join public.care_machines m on m.id = e.machine_id
                  where e.photo_url = _nome and public.care_can_access_unit(_uid, m.unit_id))
      or exists (select 1 from public.care_maintenance_returns r join public.care_machines m on m.id = r.machine_id
                  where r.photo_url = _nome and public.care_can_access_unit(_uid, m.unit_id))
      or exists (select 1 from public.care_supply_requests q
                  where (q.other_photo = _nome or _nome = any(q.purchase_photos)) and public.care_can_access_unit(_uid, q.unit_id))
$$;
revoke execute on function public.care_foto_da_minha_unidade(uuid, text) from public, anon;
grant execute on function public.care_foto_da_minha_unidade(uuid, text) to authenticated, service_role;

drop policy if exists "care-photos read" on storage.objects;
create policy "care-photos read" on storage.objects for select
  using (bucket_id = 'care-photos' and (
    (storage.foldername(name))[1] = any (array['products','produtos','bts'])
    or (public.care_is_membro(auth.uid()) and (owner = auth.uid() or (storage.foldername(name))[2] = auth.uid()::text or public.care_foto_da_minha_unidade(auth.uid(), name)))
  ));

drop policy if exists "care-photos insert" on storage.objects;
create policy "care-photos insert" on storage.objects for insert
  with check (bucket_id = 'care-photos' and case (storage.foldername(name))[1]
    when 'products' then public.care_can_edit_catalog(auth.uid())
    when 'produtos' then public.care_can_edit_catalog(auth.uid())
    when 'bts' then public.is_approved(auth.uid())
    when 'occurrences' then public.care_is_membro(auth.uid()) and (storage.foldername(name))[2] = auth.uid()::text
    when 'machines' then public.care_is_membro(auth.uid()) and public.care_foto_da_minha_unidade(auth.uid(), name)
    else public.care_is_membro(auth.uid())
  end);

drop policy if exists "care-photos update" on storage.objects;
create policy "care-photos update" on storage.objects for update
  using (bucket_id = 'care-photos' and (owner = auth.uid() or (storage.foldername(name))[2] = auth.uid()::text or (public.care_is_gestao(auth.uid()) and public.care_foto_da_minha_unidade(auth.uid(), name))))
  with check (bucket_id = 'care-photos' and (owner = auth.uid() or (storage.foldername(name))[2] = auth.uid()::text or (public.care_is_gestao(auth.uid()) and public.care_foto_da_minha_unidade(auth.uid(), name))));

drop policy if exists "care-photos delete" on storage.objects;
create policy "care-photos delete" on storage.objects for delete
  using (bucket_id = 'care-photos' and (owner = auth.uid() or (storage.foldername(name))[2] = auth.uid()::text or (public.care_is_gestao(auth.uid()) and public.care_foto_da_minha_unidade(auth.uid(), name))));
