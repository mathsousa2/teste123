-- 0201 — M4 Acordo: a ordem das categorias na ACADEMIA é a do PDF (seção 2), diferente da ordem da M4 (seção 1).
-- `ordem` fica sendo a da M4; `ordem_academia` (null = não aparece na academia) é a da unidade. Reversível: drop column.
alter table public.m4_acordo_categorias add column ordem_academia int;
update public.m4_acordo_categorias c set ordem_academia = v.o
  from (values ('gestao',1),('imovel',2),('societario',3),('trabalho',4),('fornecedores',5),('bancos',6),
               ('comercial',7),('licencas',8),('aluno',9),('contencioso',10),('rede_marca',11)) as v(k,o)
 where c.key = v.k;
