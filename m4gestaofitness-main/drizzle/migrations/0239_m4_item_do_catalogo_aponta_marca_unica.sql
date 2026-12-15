-- 0239 — O item do catálogo aponta para a marca ÚNICA (0236) e o «setor» do Zelo deixa de ser obrigatório: o catálogo
-- agora cataloga tudo do inventário (climatização, predial, móveis…), e setor só existe para treino
-- (cardio/musculação/peso livre). Aditiva: o setor dos 1.945 itens fica como está.
alter table public.care_products add column marca_id uuid references public.m4_catalogo_marcas(id);
update public.care_products p set marca_id = b.marca_id from public.care_brands b where b.id = p.brand_id;
alter table public.care_products alter column sector drop not null;
create index care_products_marca on public.care_products (marca_id);
