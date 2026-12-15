-- 0225 — Acessível/PNE nas áreas (Gustavo 11/12: «opção de adicionar dentro do vestiário feminino/banheiro
-- acessibilidade/PNE assim como nos banheiros únicos mistos ou banheiros acessíveis/PNE ao invés de banheiro PNE /
-- vestiários acessíveis/PNE»).
-- 1. Marca na ÁREA, não tipo duplicado: m4_unidade_areas.acessivel. O tipo diz se aceita e como se lê
--    (m4_area_tipos.rotulo_acessivel): vestiários = «com banheiro acessível/PNE» (o banheiro fica dentro);
--    banheiros feminino, masculino e único misto = «acessível/PNE». Tipo sem rótulo não aceita a marca.
-- 2. «Banheiro PNE» passa a se chamar «Banheiro acessível/PNE» (mesmo slug) e entra «Vestiário acessível/PNE».
-- Dado: nenhuma área existente muda (acessivel nasce false).
-- Reversível: coluna nova com padrão false; nome antigo era «Banheiro PNE».

alter table public.m4_area_tipos add column rotulo_acessivel text check (rotulo_acessivel is null or char_length(btrim(rotulo_acessivel)) between 1 and 60);
comment on column public.m4_area_tipos.rotulo_acessivel is 'Se o tipo aceita a marca acessível/PNE, como ela se lê na área. Null = não aceita.';

update public.m4_area_tipos set rotulo_acessivel = 'com banheiro acessível/PNE' where slug in ('vestiario_feminino', 'vestiario_masculino');
update public.m4_area_tipos set rotulo_acessivel = 'acessível/PNE' where slug in ('banheiro_feminino', 'banheiro_masculino', 'banheiro_misto');
update public.m4_area_tipos set nome = 'Banheiro acessível/PNE' where slug = 'banheiro_pne';
insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel) values
  ('vestiario_pne', 'Vestiário acessível/PNE', false, false, null, 75, null, null);

alter table public.m4_unidade_areas add column acessivel boolean not null default false;
comment on column public.m4_unidade_areas.acessivel is 'Marca acessível/PNE; só vale em tipo com rotulo_acessivel (o servidor confere).';
