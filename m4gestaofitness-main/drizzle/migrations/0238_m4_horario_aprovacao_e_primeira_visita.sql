-- 0238 — Gustavo 11/12/2026: «o gerente edita os horários mas só muda quando o diretor aprova» e, nos agregadores,
-- «campo de (primeira visita grátis) do usuário … [ligado/desligado] e ir para o banco também».
-- Versões que já existem ficam aprovadas. Primeira visita: null = ainda não informado (não é «não»).
alter table public.m4_unidade_horario_versoes
  add column situacao text not null default 'aprovada' check (situacao in ('pendente', 'aprovada', 'recusada')),
  add column decidida_por uuid,
  add column decidida_em timestamptz,
  add column motivo text;
alter table public.m4_unidade_agregadores add column primeira_visita_gratis boolean;
