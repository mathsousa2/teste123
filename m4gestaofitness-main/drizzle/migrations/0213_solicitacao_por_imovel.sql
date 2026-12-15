-- 0213 — «Solicitar ao M4 Acordo» por imóvel (Gustavo 10/12; passo 5 da ficha do imóvel). O pedido pode dizer de
-- QUAL imóvel é o documento (locação da Academia × do Estacionamento); ao atender, o contrato escolhido é ligado
-- ao imóvel (legal_contratos.imovel_id) se ainda não estiver ligado a outro — e a ficha do imóvel se preenche
-- pelo Acordo (decisão A). Medido antes: 0 pedidos na tabela.
-- O índice «um aberto por unidade+subcategoria» passa a contar o imóvel (sem imóvel = o de antes).
-- Atender: CREATE OR REPLACE com a mesma assinatura (ACL fica: só service_role). Corpo da 0204 + a ligação.
-- Reversível: coluna nula; voltar o índice e o corpo da 0204.

alter table public.m4_solicitacoes_acordo add column imovel_id uuid references public.m4_unidade_imoveis(id);

drop index if exists public.m4_solicitacoes_acordo_uma_aberta;
create unique index m4_solicitacoes_acordo_uma_aberta on public.m4_solicitacoes_acordo
  (unidade_id, subcategoria, coalesce(imovel_id, '00000000-0000-0000-0000-000000000000'::uuid)) where estado = 'aberta';

CREATE OR REPLACE FUNCTION public.m4_solicitacao_atender(_uid uuid, _id uuid, _contrato_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s public.m4_solicitacoes_acordo; _legal text; _cu uuid; _nome text; _sub text; _ci uuid; _imv text;
begin
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  select * into s from public.m4_solicitacoes_acordo where id = _id for update;
  if not found then raise exception 'pedido nao encontrado'; end if;
  if s.estado <> 'aberta' then raise exception 'este pedido ja foi atendido ou cancelado'; end if;

  select legal_unit_id, nome into _legal, _nome from public.m4_unidades where id = s.unidade_id;
  if not (public.has_role(_uid, 'admin'::public.app_role) or public.legal_pode_conferir(_uid, _legal)) then
    raise exception 'so quem confere contratos desta unidade no M4 Acordo atende o pedido';
  end if;

  select unidade_id, imovel_id into _cu, _ci from public.legal_contratos where id = _contrato_id;
  if _cu is distinct from s.unidade_id then
    raise exception 'o contrato escolhido nao e desta unidade';
  end if;

  if s.imovel_id is not null then
    if _ci is not null and _ci <> s.imovel_id then
      raise exception 'o contrato escolhido ja esta ligado a outro imovel';
    end if;
    update public.legal_contratos set imovel_id = s.imovel_id where id = _contrato_id and imovel_id is null;
    select nome into _imv from public.m4_unidade_imoveis where id = s.imovel_id;
  end if;

  update public.m4_solicitacoes_acordo
     set estado = 'atendida', contrato_id = _contrato_id, atendida_por = _uid, atendida_em = now()
   where id = _id;

  select nome into _sub from public.m4_acordo_subcategorias where key = s.subcategoria;
  insert into public.finance_notifications (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (s.pedido_por, 'solicitacao_atendida', 'O M4 Acordo atendeu seu pedido',
          coalesce(_nome, 'Unidade') || coalesce(' · ' || _imv, '') || ' · ' || coalesce(_sub, s.subcategoria) || ': o contrato já está no Acordo.',
          'solicitacao_acordo', s.id, _legal);
end $function$;
