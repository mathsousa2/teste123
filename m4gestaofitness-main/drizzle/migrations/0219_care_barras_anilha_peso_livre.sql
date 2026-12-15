-- 0219 — Correção da 0218 (Gustavo 10/12/2026, com fotos): acessórios são as barras e puxadores de CABO
-- (argola/giro no meio, presos no mosquetão do cross over / polia). Conferido na foto oficial EvoGear:
-- Barra reta 2.2, Barra reta de 1.2, Barra W 1.2 e Barra Reta Haste Dupla têm ponta para anilha e nenhuma
-- argola → são barras de peso livre. Voltam para treino/musculacao/peso-livre. Reversível: update inverso.
update public.care_product_categorias c
   set categoria = 'treino/musculacao/peso-livre'
  from public.care_products p
 where p.id = c.product_id and c.principal and c.categoria = 'treino/musculacao/acessorios'
   and p.manufacturer_code in ('EVO061262','EVO061263','EVO061264','EVO061267');
