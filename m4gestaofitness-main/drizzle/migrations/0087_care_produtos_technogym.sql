-- Catálogo Technogym no M4 Care (04/11/2026): 269 produtos de technogym.com (sitemaps de 49 países, 451 códigos),
-- do catálogo Technogym Collection Commercial Edition (446 págs.) e da biblioteca 3D do ECDESIGN5.
-- Medida: a do site; o catálogo ou a família decide onde o site repete a de outro aparelho (nas notas do produto).
-- Ordem: main no ar → 0086 → esta → as 6 partes seguintes. id = md5('tg:'||código)::uuid.
-- Reversível: delete from public.care_products where brand_id in (select id from public.care_brands where name='Technogym');
--             delete from public.care_brands where name='Technogym';
insert into public.care_load_maintenance (load_type, parts_notes, preventive_notes) values
  ('motor_eletronico', 'motor, tela touch, cabos elétricos e fonte de alimentação', 'não tem bateria nem trilho: conferir atualização da tela, aterramento e limpeza; manutenção do motor é do fabricante')
on conflict (load_type) do nothing;

insert into public.care_brands (name, sector, default_selection_system_id) values
  ('Technogym', 'musculacao', '9a0a1f0c-72a1-4e98-83e5-049277297b4b'),
  ('Technogym', 'cardio', null),
  ('Technogym', 'peso_livre', null)
on conflict (sector, name) do nothing;

insert into public.care_models (brand_id, name)
select b.id, v.mo from (values
  ('cardio', 'Artis'),
  ('cardio', 'Excite'),
  ('cardio', 'Excite REV'),
  ('cardio', 'Group Cycle'),
  ('cardio', 'Home'),
  ('cardio', 'Personal'),
  ('cardio', 'Skill'),
  ('cardio', 'Technogym'),
  ('musculacao', 'Artis'),
  ('musculacao', 'Biostrength'),
  ('musculacao', 'Cable Stations'),
  ('musculacao', 'Fitness Benches'),
  ('musculacao', 'Kinesis'),
  ('musculacao', 'Personal'),
  ('musculacao', 'Pure Strength'),
  ('musculacao', 'Selection 700'),
  ('musculacao', 'Selection 900'),
  ('musculacao', 'Selection Med'),
  ('musculacao', 'Unica'),
  ('peso_livre', 'Fitness Benches'),
  ('peso_livre', 'Flexability'),
  ('peso_livre', 'Performance Benches'),
  ('peso_livre', 'Personal'),
  ('peso_livre', 'Pilates'),
  ('peso_livre', 'Pure Strength Rigs'),
  ('peso_livre', 'Racks'),
  ('peso_livre', 'Storage'),
  ('peso_livre', 'Technogym'),
  ('peso_livre', 'Universe')
) as v(setor, mo) join public.care_brands b on b.name='Technogym' and b.sector=v.setor::public.care_sector
on conflict (brand_id, name) do nothing;
