-- 0203 · Apontamentos (Gustavo 10/12/2026): «Contrato x Acordado x Sendo feito x qualquer outra
-- variável -> apontamento»; basta UMA fonte não bater. Uma tabela só para todos os módulos; a aba
-- «Apontamentos» é fixa no M4 Contas e no M4 Acordo; Correções entra dentro dela.
--
-- 🔴 Nada se apaga: «Corrigir o cadastro» grava LINHA NOVA no contrato da unidade (o anterior fica
-- no histórico, como em `novoContrato`) ou guarda o «antes» do campo que muda. «Não corrigir» exige
-- motivo; com «vale até», o apontamento volta a valer como aberto quando a data passa.
--
-- Quem decide: hoje administrador ou diretor (a mesma porta de Correções). A regra «quem decide
-- pelo par de fontes» está pendente com o Gustavo (PDF de decisões pendentes, 10/12).

create table if not exists public.m4_apontamentos (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  assunto text not null,
  chave text not null,
  modulos text[] not null check (modulos <@ array['contas','acordo','equipe','zelo','insumo']::text[] and cardinality(modulos) > 0),
  par text not null,
  fontes jsonb not null,
  correcao jsonb,
  contrato_id uuid references public.legal_contratos(id),
  estado text not null default 'aberto' check (estado in ('aberto','corrigido','nao_corrigido')),
  motivo text,
  vale_ate date,
  antes jsonb,
  depois jsonb,
  decidido_por uuid references auth.users(id),
  decidido_em timestamptz,
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users(id)
);
create unique index if not exists m4_apontamentos_um_aberto
  on public.m4_apontamentos (unidade_id, chave) where estado = 'aberto';
alter table public.m4_apontamentos enable row level security;
-- Sem policy: leitura e escrita só pelo servidor (service_role), que confere o papel antes.

-- ── Decidir ───────────────────────────────────────────────────────────────────
create or replace function public.m4_apontamento_decidir(
  _uid uuid, _id uuid, _saida text, _motivo text, _vale_ate date
) returns void
language plpgsql security definer set search_path to 'public'
as $$
declare a public.m4_apontamentos; _antes jsonb; _depois jsonb; _ult public.m4_unidade_contratos; _novo uuid;
begin
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  if not (public.has_role(_uid, 'admin'::public.app_role) or public.has_role(_uid, 'diretor'::public.app_role)) then
    raise exception 'so a direcao decide um apontamento';
  end if;

  select * into a from public.m4_apontamentos where id = _id for update;
  if not found then raise exception 'apontamento nao encontrado'; end if;
  if not (a.estado = 'aberto' or (a.estado = 'nao_corrigido' and a.vale_ate is not null and a.vale_ate < current_date)) then
    raise exception 'este apontamento ja foi decidido';
  end if;

  if _saida = 'nao_corrigir' then
    if char_length(btrim(coalesce(_motivo, ''))) < 12 then
      raise exception 'o motivo e obrigatorio (12 caracteres ou mais)';
    end if;
    update public.m4_apontamentos
       set estado = 'nao_corrigido', motivo = btrim(_motivo), vale_ate = _vale_ate,
           decidido_por = _uid, decidido_em = now()
     where id = _id;
    return;
  end if;

  if _saida <> 'corrigir' then raise exception 'saida desconhecida: %', _saida; end if;
  if a.correcao is null then raise exception 'este apontamento nao diz o que corrigir'; end if;

  if a.correcao->>'tipo' = 'unidade_contrato' then
    -- Linha nova no contrato da unidade, copiando a última e trocando só os campos do apontamento.
    select * into _ult from public.m4_unidade_contratos
     where unidade_id = a.unidade_id order by inicio desc nulls last, criado_em desc limit 1;
    _antes := case when _ult.id is null then null else to_jsonb(_ult) end;
    insert into public.m4_unidade_contratos (
      unidade_id, inicio, ate, royalties_tipo, royalties_valor, royalties_dia,
      fundo_tipo, fundo_valor, fundo_dia, reajuste_indice, reajuste_mes, criado_por)
    values (
      a.unidade_id, _ult.inicio, _ult.ate,
      coalesce(a.correcao->'campos'->>'royalties_tipo', _ult.royalties_tipo),
      coalesce((a.correcao->'campos'->>'royalties_valor')::numeric, _ult.royalties_valor),
      coalesce((a.correcao->'campos'->>'royalties_dia')::smallint, _ult.royalties_dia),
      coalesce(a.correcao->'campos'->>'fundo_tipo', _ult.fundo_tipo),
      coalesce((a.correcao->'campos'->>'fundo_valor')::numeric, _ult.fundo_valor),
      coalesce((a.correcao->'campos'->>'fundo_dia')::smallint, _ult.fundo_dia),
      _ult.reajuste_indice, _ult.reajuste_mes, _uid)
    returning id into _novo;
    select to_jsonb(c) into _depois from public.m4_unidade_contratos c where c.id = _novo;
  elsif a.correcao->>'tipo' = 'unidade_endereco' then
    select jsonb_build_object('cep', u.cep, 'logradouro', u.logradouro, 'numero', u.numero,
                              'complemento', u.complemento, 'bairro', u.bairro, 'cidade', u.cidade, 'uf', u.uf)
      into _antes from public.m4_unidades u where u.id = a.unidade_id;
    update public.m4_unidades u set
      cep = coalesce(a.correcao->'campos'->>'cep', u.cep),
      logradouro = coalesce(a.correcao->'campos'->>'logradouro', u.logradouro),
      numero = coalesce(a.correcao->'campos'->>'numero', u.numero),
      bairro = coalesce(a.correcao->'campos'->>'bairro', u.bairro),
      cidade = coalesce(a.correcao->'campos'->>'cidade', u.cidade),
      uf = coalesce(a.correcao->'campos'->>'uf', u.uf),
      atualizado_em = now()
     where u.id = a.unidade_id;
    _depois := a.correcao->'campos';
  else
    raise exception 'tipo de correcao desconhecido: %', a.correcao->>'tipo';
  end if;

  update public.m4_apontamentos
     set estado = 'corrigido', antes = _antes, depois = _depois,
         decidido_por = _uid, decidido_em = now(), motivo = nullif(btrim(coalesce(_motivo, '')), '')
   where id = _id;
end $$;
revoke execute on function public.m4_apontamento_decidir(uuid, uuid, text, text, date) from public, anon, authenticated;
grant execute on function public.m4_apontamento_decidir(uuid, uuid, text, text, date) to service_role;

-- ── Aviso no sininho de quem decide (diretores aprovados), no módulo onde ele aparece ────────
create or replace function public.m4_apontamento_avisar() returns trigger
language plpgsql security definer set search_path to 'public'
as $$
declare _unit text; _nome text;
begin
  select u.legal_unit_id, u.nome into _unit, _nome from public.m4_unidades u where u.id = new.unidade_id;
  if 'contas' = any(new.modulos) then
    insert into public.finance_notifications (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
    select r.user_id, 'apontamento', 'Apontamento novo · ' || new.assunto,
           coalesce(_nome, 'Unidade') || ': ' || new.par || ' não batem.', 'apontamento', new.id, _unit
      from public.user_roles r join public.profiles p on p.id = r.user_id
     where r.role = 'diretor'::public.app_role and p.status = 'approved';
  end if;
  if 'acordo' = any(new.modulos) then
    insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
    select r.user_id, 'apontamento', 'Apontamento novo · ' || new.assunto,
           coalesce(_nome, 'Unidade') || ': ' || new.par || ' não batem.', 'apontamento', new.id, _unit
      from public.user_roles r join public.profiles p on p.id = r.user_id
     where r.role = 'diretor'::public.app_role and p.status = 'approved';
  end if;
  return new;
end $$;
revoke execute on function public.m4_apontamento_avisar() from public, anon, authenticated;
grant execute on function public.m4_apontamento_avisar() to service_role;
drop trigger if exists m4_apontamentos_avisar on public.m4_apontamentos;
create trigger m4_apontamentos_avisar after insert on public.m4_apontamentos
  for each row execute function public.m4_apontamento_avisar();

-- ── Os três apontamentos reais de Rio das Pedras (COF guardada no Acordo em 10/12) ──────────
-- Fontes: quadro-resumo do contrato de franquia (COF pág. 91) × padrão da marca Gaviões
-- (m4_marcas, «a conferir») × ficha da unidade (m4_unidades). O «feito» ainda não tem fonte ligada.
insert into public.m4_apontamentos (unidade_id, assunto, chave, modulos, par, fontes, correcao, contrato_id)
select u.id, x.assunto, x.chave, x.modulos, x.par, x.fontes, x.correcao, c.id
  from public.m4_unidades u
  cross join lateral (values
    ('Royalties', 'franquia.royalties', array['acordo','contas'], 'contrato × acordado',
     '[{"nome":"Contrato","origem":"COF Rio das Pedras, quadro-resumo (pág. 91)","valor":"8% do faturamento bruto, dia 10"},
       {"nome":"Acordado","origem":"Marcas › Gaviões (padrão, a conferir)","valor":"5% do faturamento bruto"},
       {"nome":"Feito","origem":"extrato × faturamento do EVO","valor":null}]'::jsonb,
     '{"tipo":"unidade_contrato","campos":{"royalties_tipo":"percentual","royalties_valor":8,"royalties_dia":10}}'::jsonb),
    ('Fundo de propaganda', 'franquia.fundo', array['acordo','contas'], 'contrato × acordado',
     '[{"nome":"Contrato","origem":"COF Rio das Pedras, quadro-resumo (pág. 91)","valor":"1% do faturamento bruto, dia 10"},
       {"nome":"Acordado","origem":"Marcas › Gaviões (padrão, a conferir)","valor":"R$ 2.000,00 fixo por mês"},
       {"nome":"Feito","origem":"extrato × faturamento do EVO","valor":null}]'::jsonb,
     '{"tipo":"unidade_contrato","campos":{"fundo_tipo":"percentual","fundo_valor":1,"fundo_dia":10}}'::jsonb),
    ('Endereço da unidade', 'unidade.endereco', array['acordo'], 'contrato × ficha da unidade',
     '[{"nome":"Contrato","origem":"COF Rio das Pedras, quadro-resumo (pág. 91)","valor":"Av. Rio das Pedras, 341 · Aricanduva · CEP 03453-100"},
       {"nome":"Ficha da unidade","origem":"Configurações › Unidades","valor":"Av. Rio das Pedras, 341 · Parque Maria Luiza · CEP 03453-000"}]'::jsonb,
     '{"tipo":"unidade_endereco","campos":{"bairro":"Aricanduva","cep":"03453100"}}'::jsonb)
  ) as x(assunto, chave, modulos, par, fontes, correcao)
  left join public.legal_contratos c on c.unit_id = 'rdp' and c.subcategoria = 'rede_franquia'
 where u.legal_unit_id = 'rdp'
   and not exists (select 1 from public.m4_apontamentos a where a.unidade_id = u.id and a.chave = x.chave);
