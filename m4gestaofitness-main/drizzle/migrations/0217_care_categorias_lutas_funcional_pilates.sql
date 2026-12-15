-- 0217 — Lutas, Funcional e Pilates: uma categoria só cada, controle POR QUANTIDADE (Gustavo 10/12/2026).
-- «não precisa criar 2 categorias pra eles… como são poucos equipamentos dá pra registrar tudo em um lugar só»;
-- «saco de boxe não tem número de série nem espaldar, vão ter o mesmo registro por quantidade e código do produto do
-- fabricante / foto etc.» — descarta a divisão aparelhos × acessórios e a categoria «mista».
-- Reversível: update de volta para NULL.
update public.care_categorias set controle = 'quantidade'
 where slug in ('treino/lutas', 'treino/funcional', 'treino/pilates');
