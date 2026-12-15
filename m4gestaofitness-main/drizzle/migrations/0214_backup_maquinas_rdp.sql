-- 0214 — Cópia das máquinas do Zelo antes do redesenho (Gustavo 10/12/2026): «as 180 maquinas nao precisam valer
-- agora, precisamos de um backup delas e da posiçao delas para depois incluirmos da nova maneira». Também: os QR
-- codes vão mudar com a estrutura nova de URL (/gavioes/<unidade>/...).
-- Só COPIA: care_machines, care_floorplans e care_units ficam intactas. Tabelas de cópia com RLS e sem policy
-- (só o servidor lê). Medido antes: 180 máquinas (todas de Rio das Pedras, todas com posição, 2 andares), 2 plantas.
-- Reversível: drop das três tabelas de cópia (nada mais muda).

create table public.backup_care_machines_20261210 as
select m.*,
       p.name as produto_nome, p.secondary_name as produto_nome_secundario, p.manufacturer_code as produto_codigo,
       p.sector::text as produto_setor, b.name as marca_nome, u.code as unidade_code, u.name as unidade_nome,
       now() as copiado_em
  from public.care_machines m
  left join public.care_products p on p.id = m.product_id
  left join public.care_brands b on b.id = p.brand_id
  left join public.care_units u on u.id = m.unit_id;

create table public.backup_care_floorplans_20261210 as select f.*, now() as copiado_em from public.care_floorplans f;
create table public.backup_care_units_20261210 as select u.*, now() as copiado_em from public.care_units u;

alter table public.backup_care_machines_20261210 enable row level security;
alter table public.backup_care_floorplans_20261210 enable row level security;
alter table public.backup_care_units_20261210 enable row level security;
revoke all on public.backup_care_machines_20261210, public.backup_care_floorplans_20261210, public.backup_care_units_20261210 from public, anon, authenticated;

comment on table public.backup_care_machines_20261210 is 'Cópia de care_machines em 10/12/2026 (180, RDP) com nome/marca/código do modelo e posição no mapa — para recriar as máquinas na estrutura nova (catálogo M4 + filial por unidade).';
comment on table public.backup_care_floorplans_20261210 is 'Cópia de care_floorplans em 10/12/2026 (plantas dos andares).';
comment on table public.backup_care_units_20261210 is 'Cópia de care_units em 10/12/2026.';
