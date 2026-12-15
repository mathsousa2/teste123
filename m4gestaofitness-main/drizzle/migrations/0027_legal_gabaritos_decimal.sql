alter table public.legal_gabaritos
  drop constraint if exists legal_gabaritos_tipo_ck;

alter table public.legal_gabaritos
  add constraint legal_gabaritos_tipo_ck
  check (tipo = any (array['texto','numero','data','moeda','percentual','decimal']));

comment on column public.legal_gabaritos.tipo is
  'Como o leitor converte o valor impresso. texto = não converte; numero = inteiro, '
  'com min_num/max_num; decimal = número com casas (área, medida); moeda = valor em '
  'reais; percentual = número com casas, do que está impresso; data = dd/mm/aaaa.';

update public.legal_gabaritos set tipo = 'decimal'
 where perfil = 'iptu' and campo in ('area_construida', 'area_terreno');
