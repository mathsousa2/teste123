-- ---------------------------------------------------------------------------
-- 1. As duas policies de update saem PRIMEIRO.
-- ---------------------------------------------------------------------------
drop policy legal_campos_conferir on public.legal_campos;
drop policy legal_faixas_conferir on public.legal_faixas;

-- ---------------------------------------------------------------------------
-- 2. O advogado entra em quem confere.
-- ---------------------------------------------------------------------------
create or replace function public.legal_pode_conferir(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid,
         array['admin','diretor','gerente_geral','advogado']::public.legal_role[])
  )
$$;

-- ---------------------------------------------------------------------------
-- 3. Conferir um campo.
-- ---------------------------------------------------------------------------
create or replace function public.legal_conferir_campo(_campo_id uuid, _valor text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c record; _unit text; _confirmado text;
begin
  select k.contrato_id, k.valor_texto, k.conferido_em, k.trecho, k.nao_encontrado
    into c from public.legal_campos k where k.id = _campo_id;
  if not found then raise exception 'campo nao encontrado'; end if;

  _unit := public.legal_unidade_do_contrato(c.contrato_id);
  if not public.legal_pode_conferir(auth.uid(), _unit) then
    raise exception 'sem permissao para conferir neste contrato';
  end if;

  -- Reconfirmar sem valor não pode apagar a correção de uma pessoa.
  if c.conferido_em is not null and _valor is null then
    return null;
  end if;

  -- D4: sem trecho de origem, o valor só pode ser DIGITADO.
  if _valor is null
     and not (not coalesce(c.nao_encontrado, false)
              and coalesce(btrim(c.trecho), '') <> '') then
    raise exception 'sem trecho de origem, este valor so pode ser digitado';
  end if;

  _confirmado := coalesce(nullif(btrim(coalesce(_valor, '')), ''), c.valor_texto);
  if coalesce(btrim(_confirmado), '') = '' then
    raise exception 'este campo nao tem valor para confirmar — digite um';
  end if;

  update public.legal_campos
     set valor_confirmado = _confirmado,
         conferido_em     = now(),
         conferido_por    = auth.uid()
   where id = _campo_id;

  return c.contrato_id;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Desfazer a conferência de um campo.
-- ---------------------------------------------------------------------------
create or replace function public.legal_desfazer_campo(_campo_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _contrato uuid;
begin
  select k.contrato_id into _contrato from public.legal_campos k where k.id = _campo_id;
  if _contrato is null then raise exception 'campo nao encontrado'; end if;
  if not public.legal_pode_conferir(auth.uid(),
        public.legal_unidade_do_contrato(_contrato)) then
    raise exception 'sem permissao para conferir neste contrato';
  end if;

  update public.legal_campos
     set valor_confirmado = null, conferido_em = null, conferido_por = null
   where id = _campo_id;

  return _contrato;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Conferir e desfazer um degrau.
-- ---------------------------------------------------------------------------
create or replace function public.legal_conferir_faixa(_faixa_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _contrato uuid;
begin
  select f.contrato_id into _contrato from public.legal_faixas f where f.id = _faixa_id;
  if _contrato is null then raise exception 'degrau nao encontrado'; end if;
  if not public.legal_pode_conferir(auth.uid(),
        public.legal_unidade_do_contrato(_contrato)) then
    raise exception 'sem permissao para conferir neste contrato';
  end if;

  update public.legal_faixas
     set conferido_em = now(), conferido_por = auth.uid()
   where id = _faixa_id;

  return _contrato;
end $$;

create or replace function public.legal_desfazer_faixa(_faixa_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _contrato uuid;
begin
  select f.contrato_id into _contrato from public.legal_faixas f where f.id = _faixa_id;
  if _contrato is null then raise exception 'degrau nao encontrado'; end if;
  if not public.legal_pode_conferir(auth.uid(),
        public.legal_unidade_do_contrato(_contrato)) then
    raise exception 'sem permissao para conferir neste contrato';
  end if;

  update public.legal_faixas
     set conferido_em = null, conferido_por = null
   where id = _faixa_id;

  return _contrato;
end $$;
