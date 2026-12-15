-- 0241 — Tipo de área «Escada» (Gustavo 11/12: «não consigo ligar a área da planta à Escada»).
-- A planta de Rio das Pedras e a de Aricanduva têm contornos ESCADA (central, fundos, recepção) e não havia tipo para
-- ligar: a escada ficava dentro da forma da Musculação. Escada é área do andar como depósito: várias por unidade,
-- numeradas (Escada 1, Escada 2…), nome livre («Escada central»), em qualquer uso de imóvel.
-- Só catálogo de tipos: nenhuma área de unidade é criada aqui. Reverter: update m4_area_tipos set ativo=false where slug='escada'.
insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero, rotulo_acessivel, ativo, so_terreo, tem_vagas, tem_cobertura, usos)
values ('escada', 'Escada', false, true, 'Escada central', 132, 'Escada', null, true, false, false, false, array['academia','outro','estacionamento','deposito'])
on conflict (slug) do nothing;
