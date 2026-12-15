-- 0210 — Quem confere no M4 Acordo (Gustavo 10/12: «Advogado + você»): só o cargo ADVOGADO (m4_pode acordo/editar
-- com cargo advogado na unidade) e o ADMIN do sistema (legal_admin_global = has_role admin), como reserva enquanto
-- ninguém tiver o cargo. Saem: cargos diretor, diretor_financeiro, diretor_operacoes e os papéis antigos de
-- legal_user_roles (admin/diretor/gerente_geral/advogado). Medido antes: 1 usuário, ele é admin global e é o único
-- legal_user_roles (admin) — ninguém perde acesso hoje.
-- Alcance (mesma função): conferir/desfazer campo e faixa, devolver documento (policy legal_devolucoes_devolver),
-- atender solicitação ao Acordo (m4_solicitacao_atender já aceita admin à parte). Pedir correção NÃO usa esta função
-- (legal_ve_finance, desde 14/09).
-- CREATE OR REPLACE com a mesma assinatura e retorno: a ACL fica (as policies chamam a função como authenticated).
-- Reversível: voltar ao corpo da 0186.
create or replace function public.legal_pode_conferir(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path = public as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], array['advogado'], u.id))
  )
$$;
