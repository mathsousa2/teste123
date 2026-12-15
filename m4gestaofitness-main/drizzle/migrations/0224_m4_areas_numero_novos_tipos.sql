-- 0224 — Áreas: tipos novos, padrão corrigido e salas/depósitos NUMERADOS (Gustavo 11/12, vendo a 0223 no preview).
-- 1. Padrão: «o padrão é copa para funcionários» → copa_funcionarios entra no padrão; copa continua como tipo, fora.
-- 2. Tipos novos: Copa para funcionários, Funcional, Alongamento, Avaliação física e Depósito (com nome opcional, pode
--    repetir — «depósito também com nome opcional»). Ordem do catálogo refeita para agrupar treino, apoio e banheiros.
-- 3. Numeração: «a partir do momento que você define uma sala e dá um nome essa é a sala 1 e depois … outra sala …
--    = sala 2». Tipo que repete ganha `prefixo_numero` («Sala», «Depósito») e cada área dele, `numero`: por unidade e
--    tipo, nunca reaproveitado (o servidor usa o maior já dado, ativo ou não, + 1) — a peça de inventário ligada à
--    «Sala 2» não passa a apontar para outra sala se a 2 sair. Mudar de andar não muda o número.
-- Dado: as áreas já cadastradas de tipo que repete (medido 11/12 antes de aplicar: 1 sala_aulas, em teste do Gustavo)
-- ganham número pela ordem de criação, por unidade e tipo — ativas ou não. A «copa» desativada de Aricanduva fica «copa».
-- Reversível: colunas novas nulas, tipos novos sem uso; copa volta a padrao = true se preciso.

alter table public.m4_area_tipos add column prefixo_numero text check (prefixo_numero is null or char_length(btrim(prefixo_numero)) between 1 and 30);
comment on column public.m4_area_tipos.prefixo_numero is 'Só nos tipos que repetem: «Sala», «Depósito». A área aparece como «Sala 2 · Sala de bike».';

update public.m4_area_tipos set padrao = false where slug = 'copa';
update public.m4_area_tipos set prefixo_numero = 'Sala', nome_sugerido = 'Sala fitness' where slug = 'sala_aulas';

insert into public.m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem, prefixo_numero) values
  ('copa_funcionarios', 'Copa para funcionários', true,  false, null, 55, null),
  ('funcional',         'Funcional',              false, false, null, 33, null),
  ('alongamento',       'Alongamento',            false, false, null, 36, null),
  ('avaliacao_fisica',  'Avaliação física',       false, false, null, 45, null),
  ('deposito',          'Depósito',               false, true,  null, 125, 'Depósito');

alter table public.m4_unidade_areas add column numero smallint check (numero is null or numero >= 1);
comment on column public.m4_unidade_areas.numero is 'Só nos tipos que repetem: 1, 2, 3… por unidade e tipo, nunca reaproveitado. Não muda ao trocar de andar.';
create unique index m4_unidade_areas_numero on public.m4_unidade_areas (unidade_id, tipo, numero) where numero is not null;

update public.m4_unidade_areas a
   set numero = n.numero
  from (select id, row_number() over (partition by unidade_id, tipo order by criado_em, id) as numero
          from public.m4_unidade_areas
         where tipo in (select slug from public.m4_area_tipos where varias)) n
 where a.id = n.id;
