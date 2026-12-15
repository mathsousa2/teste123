-- 0220 — Raízes do inventário da unidade (Gustavo 10/12/2026): /inventario/{equipamentos, infraestrutura, moveis, utensilios}.
-- «nem tudo de infraestrutura é equipamento, como o espelho fixo» → infraestrutura deixa de ser tipo de equipamento e
-- vira raiz própria (serve o prédio: espelho fixo, iluminação, elétrica, hidráulica, portas, piso, bebedouro, extintor),
-- por peça. Móveis (cadeira, mesa, sofá, balcão, armário) e utensílios (secador, micro-ondas, espelho móvel, lixeira)
-- por quantidade. O que se gasta (papel, limpeza) NÃO é inventário: vai para M4 Insumo › Compras.
-- Os tipos de equipamento passam a ter pai 'equipamentos'; os slugs NÃO mudam (care_product_categorias aponta para
-- eles) — o endereço completo sai da cadeia de pais. Nenhum produto muda de categoria.
-- Reversível: pai de volta para NULL nos 5 tipos e delete das 3 raízes novas (nenhuma tem produto).
insert into public.care_categorias (slug, nome, pai, controle, ordem) values
  ('equipamentos', 'Equipamentos', null, null, 5),
  ('moveis', 'Móveis', null, 'quantidade', 110),
  ('utensilios', 'Utensílios', null, 'quantidade', 120);

update public.care_categorias set pai = 'equipamentos'
 where slug in ('treino', 'climatizacao', 'informatica', 'controle-de-acesso', 'som-e-imagem');
