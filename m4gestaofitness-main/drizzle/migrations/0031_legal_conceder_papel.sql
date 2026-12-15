-- 0031 — o M4 Legal passa a aceitar concessão direta de papel.
--
-- POR QUÊ: até aqui, o crachá do Legal só nascia no aceite —
-- `legal_convite_aceitar()` tem `Args: never` e só funciona sobre quem está
-- logado, então nem a direção podia dar acesso a alguém. Quem já usava o M4
-- recebia um convite por e-mail para entrar onde já entrava.
--
-- Isso não era proteção pensada: o M4 Legal nasceu de uma função do M4 Finance
-- (conciliar contrato) e cresceu sem planejamento — a regra é herança da
-- origem, não decisão. Finance (`change_user_role`) e Care (`updateCareMember`)
-- já concedem direto; só o Legal não.
--
-- O QUE ESTA FUNÇÃO NÃO AFROUXA:
--   · a guarda continua sendo `legal_direcao()`, a mesma que `convidarParaLegal`
--     já exige — nenhuma porta nova, o mesmo porteiro;
--   · quem recebe é avisado por e-mail (o aviso do M4, fora do banco);
--   · `created_by` grava quem concedeu, então o acesso tem origem rastreável.
--
-- ⚠️ Convite continua existindo e continua sendo o caminho de quem NÃO tem
-- conta. Esta função é só para quem já está no M4.

create or replace function public.legal_conceder_papel(
  _alvo uuid,
  _role legal_role,
  _unit_ids text[]
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare _uid uuid;
begin
  _uid := auth.uid();
  if _uid is null then
    raise exception 'e preciso estar autenticado';
  end if;

  -- 🔴 A guarda no CORPO, não só na tela: toda função nasce alcançável pelo
  -- navegador, e a chave `anon` é pública (CLAUDE.md §4.1).
  if not public.legal_direcao(_uid) then
    raise exception 'so a direcao do M4 Legal pode conceder acesso';
  end if;

  if _alvo is null then
    raise exception 'informe a pessoa que recebe o acesso';
  end if;

  -- Mesma regra do convite: admin enxerga todas as unidades e não recebe
  -- nenhuma; os demais precisam de ao menos uma.
  if _role = 'admin' then
    if coalesce(cardinality(_unit_ids), 0) <> 0 then
      raise exception 'o administrador do M4 Legal enxerga todas as unidades — nao marque nenhuma';
    end if;
  else
    if coalesce(cardinality(_unit_ids), 0) < 1 then
      raise exception 'escolha ao menos uma unidade';
    end if;
  end if;

  -- Trocar papel é apagar e reinserir, como o Care já faz: papel antigo que
  -- sobrevivesse viraria acesso que ninguem concedeu.
  delete from public.legal_user_roles where user_id = _alvo;

  if _role = 'admin' then
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    values (_alvo, _role, null, _uid)
    on conflict do nothing;
  else
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    select _alvo, _role, x, _uid from unnest(_unit_ids) as x
    on conflict do nothing;
  end if;
end;
$$;

-- 🔴 As DUAS metades (§4.1): `public` é conceito, `anon` e `authenticated` são
-- papéis NOMEADOS com concessão explícita — revogar de um não revoga do outro.
-- E este projeto tem ALTER DEFAULT PRIVILEGES concedendo EXECUTE a ambos, então
-- a função nasce alcançável pelo navegador mesmo sem ninguém pedir.
revoke execute on function public.legal_conceder_papel(uuid, legal_role, text[])
  from public, anon;

-- `authenticated` PRECISA executar: quem chama é a tela, com a sessão da pessoa.
-- A defesa é `legal_direcao()` no corpo, não a ausência de grant.
grant execute on function public.legal_conceder_papel(uuid, legal_role, text[])
  to authenticated, service_role;
