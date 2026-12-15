-- 0096 — Logos das marcas de equipamento (23/11/2026).
-- Pedido do Gustavo (23/11): logos das marcas no Pátio e no Care, cadastrados
-- pelo Care. Uma linha por MARCA, achada pela `chave` (nome sem acento, espaço
-- nem caixa: «Hammer Strength» → «hammerstrength»). Não é FK para care_brands
-- de propósito: lá a marca se repete por setor (Technogym aparece 3 vezes), e o
-- Pátio também usa marca digitada em equipamento próprio.
-- Arquivos: carga inicial aponta para /marcas/* (estáticos do site, mesmos 23
-- arquivos conferidos em claude.ai/artifact/HJUN4AUzN4KD2D7LSUgY3r); envio pelo
-- Care vai para o bucket PÚBLICO «marcas-logos» (logo de marca não é dado
-- sensível; PDF/PNG do Pátio carregam sem assinar URL).
-- Leitura: qualquer pessoa logada. Escrita: quem já edita o catálogo do Care
-- (care_can_edit_catalog) — tabela e bucket.
-- Aditiva: nada existente muda. Reversível: drop da tabela, das 3 policies do
-- bucket e do bucket (enquanto ninguém tiver enviado arquivo, nada se perde).

create table if not exists public.marcas_logos (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique check (chave ~ '^[a-z0-9]{1,80}$'),
  nome text not null check (char_length(nome) between 1 and 80),
  claro_url text not null check (char_length(claro_url) <= 500),
  claro_aspecto numeric not null check (claro_aspecto > 0 and claro_aspecto < 60),
  claro_gerado boolean not null default false,
  escuro_url text not null check (char_length(escuro_url) <= 500),
  escuro_aspecto numeric not null check (escuro_aspecto > 0 and escuro_aspecto < 60),
  escuro_gerado boolean not null default false,
  otico numeric not null default 1 check (otico between 0.5 and 2),
  sem_silhueta boolean not null default false,
  fonte text check (fonte is null or char_length(fonte) <= 300),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

alter table public.marcas_logos enable row level security;

drop policy if exists marcas_logos_read on public.marcas_logos;
create policy marcas_logos_read on public.marcas_logos
  for select to authenticated using (true);

drop policy if exists marcas_logos_write on public.marcas_logos;
create policy marcas_logos_write on public.marcas_logos
  for all to authenticated
  using (public.care_can_edit_catalog(auth.uid()))
  with check (public.care_can_edit_catalog(auth.uid()));

-- quem não está logado não lê nem escreve (RLS sem policy para anon)
revoke all on public.marcas_logos from anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marcas-logos', 'marcas-logos', true, 2097152, array['image/png', 'image/svg+xml'])
on conflict (id) do nothing;

drop policy if exists "marcas-logos insert" on storage.objects;
create policy "marcas-logos insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'marcas-logos' and public.care_can_edit_catalog(auth.uid()));

drop policy if exists "marcas-logos update" on storage.objects;
create policy "marcas-logos update" on storage.objects
  for update to authenticated
  using (bucket_id = 'marcas-logos' and public.care_can_edit_catalog(auth.uid()))
  with check (bucket_id = 'marcas-logos' and public.care_can_edit_catalog(auth.uid()));

drop policy if exists "marcas-logos delete" on storage.objects;
create policy "marcas-logos delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'marcas-logos' and public.care_can_edit_catalog(auth.uid()));

-- carga inicial: as 12 marcas do catálogo, com os arquivos estáticos do site
insert into public.marcas_logos
  (chave, nome, claro_url, claro_aspecto, claro_gerado, escuro_url, escuro_aspecto, escuro_gerado, otico, sem_silhueta)
values
  ('buckler', 'Buckler', '/marcas/buckler-claro.svg', 6.303, true, '/marcas/buckler-escuro.svg', 6.303, false, 1, false),
  ('cimerian', 'Cimerian', '/marcas/cimerian-claro.png', 10.568, true, '/marcas/cimerian-escuro.png', 10.568, false, 1, false),
  ('cybex', 'Cybex', '/marcas/cybex-claro.png', 6.517, false, '/marcas/cybex-escuro.png', 6.604, false, 1, false),
  ('evogear', 'EvoGear', '/marcas/evogear-claro.svg', 7.385, true, '/marcas/evogear-escuro.svg', 7.385, false, 1, false),
  ('hammerstrength', 'Hammer Strength', '/marcas/hammer-strength-claro.svg', 8.212, false, '/marcas/hammer-strength-escuro.svg', 8.211, false, 1, false),
  ('leforzz', 'Le Forzz', '/marcas/le-forzz-claro.svg', 6.609, true, '/marcas/le-forzz-escuro.svg', 6.609, false, 1, false),
  ('lifefitness', 'Life Fitness', '/marcas/life-fitness-claro.svg', 6.159, false, '/marcas/life-fitness-escuro.svg', 6.0, false, 1, false),
  ('matrix', 'Matrix', '/marcas/matrix-claro.png', 12.4, true, '/marcas/matrix-escuro.png', 12.4, false, 1, false),
  ('movement', 'Movement', '/marcas/movement-claro.png', 7.305, false, '/marcas/movement-escuro.png', 7.305, true, 1, false),
  ('nautilus', 'Nautilus', '/marcas/nautilus-claro.png', 6.897, false, '/marcas/nautilus-escuro.png', 6.78, false, 0.93, false),
  ('technogym', 'Technogym', '/marcas/technogym.svg', 3.571, false, '/marcas/technogym.svg', 3.571, false, 1.12, true),
  ('totalhealth', 'Total Health', '/marcas/total-health-claro.png', 4.686, true, '/marcas/total-health-escuro.png', 4.686, false, 1.22, false)
on conflict (chave) do nothing;

update public.marcas_logos set fonte = case chave
  when 'buckler' then 'bucklerfit.com.br'
  when 'cimerian' then 'cimerianofficial.com'
  when 'cybex' then 'cybexintl.com (site antigo, via web.archive.org)'
  when 'evogear' then 'evogear.com.br'
  when 'hammerstrength' then 'lifefitness.com'
  when 'leforzz' then 'leforzz.com'
  when 'lifefitness' then 'lifefitness.com'
  when 'matrix' then 'br.matrixfitness.com'
  when 'movement' then 'movement.com.br'
  when 'nautilus' then 'corehandf.com'
  when 'technogym' then 'technogym.com'
  when 'totalhealth' then 'totalhealth.com.br'
end where fonte is null;
