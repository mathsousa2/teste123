-- 0299 · Cargos que a relação da contabilidade pede (D-90, Gustavo 14/12):
-- «Consultor de vendas» passa a se chamar «Recepcionista» (mesma chave: nada se perde; o nome do cargo de trabalho
-- acompanha pelo gatilho da 0287); «Estagiário de recepção» é DESATIVADO nos clientes (não se apaga);
-- novos: Manobrista, Auxiliar de manobrista, Auxiliar de estacionamento, Líder técnico, Supervisor administrativo,
-- Líder administrativo. Acesso inicial mínimo («só o próprio»), ajustável depois. CBO da relação da contabilidade
-- preenchido na Gaviões (onde estão Aricanduva e Rio das Pedras). Inserir em m4_cargos semeia os cargos de trabalho
-- de todos os clientes (gatilho da 0287).

update public.m4_cargos set nome = 'Recepcionista' where key = 'consultor_vendas' and nome = 'Consultor de vendas';
update public.m4_cargos_trabalho set ativo = false where acesso = 'estagiario_recepcao' and ativo;

insert into public.m4_cargos (key, nome, escopo, so_leitura, superior, modulos, ordem) values
  ('supervisor_administrativo', 'Supervisor administrativo', 'unidade', false, 'gerente_unidade', '{}', 77),
  ('lider_administrativo',      'Líder administrativo',      'unidade', false, 'gerente_unidade', '{}', 78),
  ('lider_tecnico',             'Líder técnico',             'unidade', false, 'gerente_unidade', '{}', 79),
  ('manobrista',                'Manobrista',                'unidade', false, 'gerente_unidade', '{}', 87),
  ('auxiliar_manobrista',       'Auxiliar de manobrista',    'unidade', false, 'gerente_unidade', '{}', 88),
  ('auxiliar_estacionamento',   'Auxiliar de estacionamento','unidade', false, 'gerente_unidade', '{}', 89)
on conflict (key) do nothing;

insert into public.m4_cargo_niveis (cargo, frente, nivel)
select c, f, 'proprio'
from unnest(array['supervisor_administrativo','lider_administrativo','lider_tecnico','manobrista','auxiliar_manobrista','auxiliar_estacionamento']) c
cross join unnest(array['acordo','equipe']) f
on conflict (cargo, frente) do nothing;

-- Garante a semeadura mesmo se o gatilho não existir neste banco.
select public.m4_semear_cargos_trabalho(null);

update public.m4_cargos_trabalho t set cbo = x.cbo
from (values ('professor_musculacao','224120'), ('consultor_vendas','422105'), ('auxiliar_limpeza','514320'),
             ('manobrista','514110'), ('auxiliar_manobrista','514110'), ('auxiliar_estacionamento','519925'),
             ('lider_tecnico','410105'), ('supervisor_administrativo','410105')) x(acesso, cbo)
where t.empresa_id = 'gavioes' and t.acesso = x.acesso and t.cbo is null;
