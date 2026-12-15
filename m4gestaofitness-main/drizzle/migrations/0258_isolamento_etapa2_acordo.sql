-- 0258 · Isolamento etapa 2, parte 2d: Acordo. As funções de acesso do Acordo deixavam passar o admin GLOBAL da M4
-- (legal_admin_global) e o papel «admin» antigo do Legal em qualquer unidade. Agora: admin do CLIENTE dono da unidade
-- (D-32/D-33/D-34), e o papel «admin» do Legal só nas unidades do mesmo cliente. Os pedidos de correção do Finance só
-- são lidos e decididos pela direção do mesmo cliente. legal_contrato_partes passa a seguir a unidade do contrato.
-- Corpo copiado de produção (13/12), trocas exatas conferidas. Mesmas assinaturas. Nada é apagado.

CREATE OR REPLACE FUNCTION public.legal_pode_unidade(_uid uuid, _unit text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select _unit is not null and (
       public.m4_admin_do_codigo_unidade(_uid, _unit)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and ((r.role = 'admin' and public.m4_mesmo_cliente_legal(_uid, _unit)) or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['ver','editar'], null, u.id))
  )
$function$;

CREATE OR REPLACE FUNCTION public.legal_pode_escrever(_uid uuid, _unit text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select _unit is not null and (
       public.m4_admin_do_codigo_unidade(_uid, _unit)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and r.role <> 'socio_investidor'
             and ((r.role = 'admin' and public.m4_mesmo_cliente_legal(_uid, _unit)) or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], null, u.id))
  )
$function$;

CREATE OR REPLACE FUNCTION public.legal_ve_finance(_uid uuid, _unit text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select _unit is not null and (
       public.m4_admin_do_codigo_unidade(_uid, _unit)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid and r.role in ('admin','diretor')
             and ((r.role = 'admin' and public.m4_mesmo_cliente_legal(_uid, _unit)) or r.unit_id = _unit)))
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], array['diretor','diretor_financeiro'], u.id))
  )
$function$;

CREATE OR REPLACE FUNCTION public.legal_pode_conferir(_uid uuid, _unit text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select _unit is not null and (
       public.m4_admin_do_codigo_unidade(_uid, _unit)
    or exists (select 1 from public.m4_unidades u where u.legal_unit_id = _unit
                and public.m4_pode(_uid, array['acordo'], array['editar'], array['advogado'], u.id))
  )
$function$;

CREATE OR REPLACE FUNCTION public.legal_correcao_devolver(_pedido_id uuid, _motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _uid uuid; _pedido public.legal_correcoes_pedidas; _quem text;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;

  if not public.has_role(_uid, 'diretor'::public.app_role) then
    raise exception 'so a direcao do M4 Finance pode decidir um pedido de correcao';
  end if;

  if _motivo is null or length(btrim(_motivo)) < 12 then
    raise exception 'diga por que esta errado — o Legal conferiu isto olhando o documento';
  end if;

  update public.legal_correcoes_pedidas
     set estado = 'devolvida', motivo = btrim(_motivo),
         decidido_por = _uid, decidido_em = now()
   where id = _pedido_id and estado = 'pendente' and public.m4_mesmo_cliente_legal(_uid, unit_id)
  returning * into _pedido;

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;

  select coalesce(nullif(btrim(p.display_name), ''), p.email, 'a direcao do M4 Finance')
    into _quem from public.profiles p where p.id = _uid;

  -- Avisa QUEM PEDIU, no sino do módulo dele. O motivo vai no corpo: sem ele a
  -- pessoa reabre o documento e chega na mesma conclusão.
  insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (_pedido.pedido_por, 'correcao_devolvida',
          'A direcao do M4 Finance devolveu seu pedido',
          _quem || ': ' || btrim(_motivo),
          'correcao_pedida', _pedido.id, _pedido.unit_id);
end $function$;

CREATE OR REPLACE FUNCTION public.legal_correcao_marcar_aplicada(_pedido_id uuid, _correcao_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _uid uuid; _pedido public.legal_correcoes_pedidas; _quem text;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  if not public.has_role(_uid, 'diretor'::public.app_role) then
    raise exception 'so a direcao do M4 Finance pode decidir um pedido de correcao';
  end if;

  update public.legal_correcoes_pedidas
     set estado = 'aplicada', correcao_id = _correcao_id,
         decidido_por = _uid, decidido_em = now()
   where id = _pedido_id and estado = 'pendente' and public.m4_mesmo_cliente_legal(_uid, unit_id)
  returning * into _pedido;

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;

  select coalesce(nullif(btrim(p.display_name), ''), p.email, 'a direcao do M4 Finance')
    into _quem from public.profiles p where p.id = _uid;

  insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (_pedido.pedido_por, 'correcao_aplicada',
          'A direcao do M4 Finance corrigiu o cadastro',
          _quem || ' aplicou a correcao que voce pediu. O cadastro e o documento agora dizem a mesma coisa.',
          'correcao_pedida', _pedido.id, _pedido.unit_id);
end $function$;

drop policy if exists "legal_contrato_partes ler" on public.legal_contrato_partes;
create policy "legal_contrato_partes ler" on public.legal_contrato_partes for select to authenticated
  using (public.legal_pode_unidade(auth.uid(), public.legal_unidade_do_contrato(contrato_id)));

drop policy if exists legal_correcoes_pedidas_leitura on public.legal_correcoes_pedidas;
create policy legal_correcoes_pedidas_leitura on public.legal_correcoes_pedidas for select to authenticated
  using (public.legal_ve_finance(auth.uid(), unit_id) or (public.has_role(auth.uid(), 'diretor'::app_role) and public.m4_mesmo_cliente_legal(auth.uid(), unit_id)));
