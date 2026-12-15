-- 0216 — Correções da 0215 achadas na revisão da lista (10/12/2026), antes do PDF das classificações.
-- 1) «Componente de Anilheiro para Banco de Supino» (EvoGear EVO05563) caiu em bancos pelo nome «banco»: guarda anilha → armazenamento.
-- 2) Universe Wall 1 Storage / 1 Storage Virtual / 3 Storage caíram em racks (a 0215 excluía «universe» da regra de storage).
--    Fotos tg-mp120 e tg-mp320: prateleiras com barra fixa em cima → principal armazenamento, responde também por racks.
-- Reversível: os updates voltam com o update inverso; os inserts são linhas de ligação.

update public.care_product_categorias c
   set categoria = 'treino/musculacao/armazenamento'
  from public.care_products p
 where p.id = c.product_id and c.principal
   and (p.name ~* '^componente de anilheiro para banco de supino$' or p.name ~* '^universe wall [13] storage');

insert into public.care_product_categorias (product_id, categoria, principal)
select p.id, 'treino/musculacao/racks', false
  from public.care_products p
 where p.name ~* '^universe wall [13] storage'
on conflict do nothing;
