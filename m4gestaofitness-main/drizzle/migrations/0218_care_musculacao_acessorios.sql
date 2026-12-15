-- 0218 — Treino › Musculação › Acessórios (Gustavo 10/12/2026): «temos também /musculação/acessórios/ para ter
-- inventário de barras de tríceps/bíceps/puxadores e etc». Controle por quantidade.
-- Movidos de peso-livre: os 14 EvoGear da série de barras avulsas e puxadores (EVO0612xx e EVO05121).
-- Ficam em peso-livre: halteres, anilhas, barras MONTADAS (peso fixo) e as barras fixas de uretano da Buckler.
-- Reversível: update de volta para treino/musculacao/peso-livre (mesmos códigos) e delete da categoria.
insert into public.care_categorias (slug, nome, pai, controle, ordem)
values ('treino/musculacao/acessorios', 'Acessórios', 'treino/musculacao', 'quantidade', 17);

update public.care_product_categorias c
   set categoria = 'treino/musculacao/acessorios'
  from public.care_products p
 where p.id = c.product_id and c.principal and c.categoria = 'treino/musculacao/peso-livre'
   and p.manufacturer_code in ('EVO061260','EVO061262','EVO061263','EVO061264','EVO061265','EVO061266','EVO061267',
                               'EVO061269','EVO061270','EVO061271','EVO061272','EVO061273','EVO061274','EVO05121');
