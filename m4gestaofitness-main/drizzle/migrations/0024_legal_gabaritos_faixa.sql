alter table public.legal_gabaritos
  add column if not exists min_num numeric,
  add column if not exists max_num numeric;

comment on column public.legal_gabaritos.min_num is
  'Menor valor aceito, para tipo numero/moeda/percentual. Nulo = sem piso.';
comment on column public.legal_gabaritos.max_num is
  'Maior valor aceito. Nulo = sem teto. O leitor devolve nulo fora da faixa.';

update public.legal_gabaritos set min_num = 1, max_num = 600
 where perfil = 'locacao' and campo = 'prazo_meses';

update public.legal_gabaritos set min_num = 1, max_num = 31
 where perfil = 'locacao' and campo = 'dia_vencimento';

update public.legal_gabaritos set min_num = 2000, max_num = 2100
 where perfil = 'iptu' and campo = 'exercicio';