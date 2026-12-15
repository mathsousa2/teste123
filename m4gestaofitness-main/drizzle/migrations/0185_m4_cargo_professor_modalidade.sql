-- 0185 — M4: cargo «Professor de modalidade» (aulas da sala fitness).
-- Pedido do Gustavo em 09/12/2026: quem dá as aulas da sala fitness são os
-- professores de modalidade, contratados como prestadores de serviço.
-- Fica abaixo do Gerente de unidade, por unidade, como o Professor de musculação.
set search_path = public;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem)
values ('professor_modalidade', 'Professor de modalidade', 'unidade', false, 'gerente_unidade', '{}', 81)
on conflict (key) do nothing;
