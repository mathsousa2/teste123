-- 0140 — CMDAP, CMDAS e HDLDAP com «Crossover» no nome, como o OP-DAP (Gustavo, 30/11/2026: buscando
-- «crossover» no Pátio só apareciam LCM-CC e OP-DAP; os da 0139 tinham entrado como «Polia Dupla Regulável»).
-- Presa a marca + código + nome atual. Reversível: trocar novo ↔ atual.
with t(marca, cod, atual, novo) as (values
('Life Fitness','CMDAP','Polia Dupla Regulável','Crossover Regulável (Polia Dupla)'),
('Life Fitness','CMDAS','Polia Dupla Regulável com Estabilização','Crossover Regulável (Polia Dupla) com Estabilização'),
('Hammer Strength','HDLDAP','Polia Dupla Regulável HD Elite','Crossover Regulável (Polia Dupla) HD Elite'))
update public.care_products p set name = t.novo, updated_at = now()
  from t join public.care_brands b on b.name = t.marca
 where p.brand_id = b.id and p.manufacturer_code = t.cod and p.name = t.atual;
