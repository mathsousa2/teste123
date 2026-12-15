-- Meu perfil: foto (10/12/2026). Mockup aprovado em 09/12: «Quadrada, no formato do M4. JPG ou PNG;
-- a gente recorta o centro» — o recorte de 512 px é feito no navegador, o arquivo chega pronto.
-- Aditiva: uma coluna nula e um bucket privado novo. Nada apagado.

alter table public.profiles add column if not exists foto_path text;
comment on column public.profiles.foto_path is 'Caminho da foto em storage perfis-fotos (<user_id>/<arquivo>.jpg); null = sem foto (mostra as iniciais).';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('perfis-fotos', 'perfis-fotos', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- Quem entra no M4 vê a foto das pessoas (lista da equipe, ficha); só a própria pessoa grava,
-- troca ou tira — e só dentro da pasta com o id dela.
create policy "perfis-fotos read" on storage.objects for select to authenticated
  using (bucket_id = 'perfis-fotos' and public.is_approved(auth.uid()));
create policy "perfis-fotos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'perfis-fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "perfis-fotos update" on storage.objects for update to authenticated
  using (bucket_id = 'perfis-fotos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'perfis-fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "perfis-fotos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'perfis-fotos' and (storage.foldername(name))[1] = auth.uid()::text);
