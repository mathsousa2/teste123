-- 0204 · «Solicitar ao M4 Acordo» (Gustavo 10/12/2026): «contratos sempre que qualquer setor precisar
-- "Solicitar ao M4 Acordo" e então vai cair como solicitação no M4 Acordo e então o módulo de acordo
-- concilia o contrato se já tiver ... ou se não inclui o contrato».
--
-- Um pedido = unidade + subcategoria do Acordo (ex.: rede_franquia) + o que se precisa. O Acordo atende
-- LIGANDO um contrato daquela unidade; o pedido fecha e quem pediu recebe aviso. Nada se apaga:
-- cancelar é estado.

create table if not exists public.m4_solicitacoes_acordo (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references public.m4_unidades(id),
  subcategoria text not null references public.m4_acordo_subcategorias(key),
  assunto text not null check (char_length(btrim(assunto)) between 3 and 500),
  origem text not null check (origem in ('configuracoes','contas','equipe','zelo','insumo','acordo')),
  pedido_por uuid not null references auth.users(id),
  pedido_em timestamptz not null default now(),
  estado text not null default 'aberta' check (estado in ('aberta','atendida','cancelada')),
  contrato_id uuid references public.legal_contratos(id),
  atendida_por uuid references auth.users(id),
  atendida_em timestamptz,
  check ((estado = 'atendida') = (contrato_id is not null))
);
create unique index if not exists m4_solicitacoes_acordo_uma_aberta
  on public.m4_solicitacoes_acordo (unidade_id, subcategoria) where estado = 'aberta';
alter table public.m4_solicitacoes_acordo enable row level security;
-- Sem policy: leitura e escrita só pelo servidor, que confere quem pede e quem atende.

-- ── Atender: liga um contrato DA MESMA unidade; só quem confere no Acordo daquela unidade ────────
create or replace function public.m4_solicitacao_atender(_uid uuid, _id uuid, _contrato_id uuid)
returns void
language plpgsql security definer set search_path to 'public'
as $$
declare s public.m4_solicitacoes_acordo; _legal text; _cu uuid; _nome text; _sub text;
begin
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  select * into s from public.m4_solicitacoes_acordo where id = _id for update;
  if not found then raise exception 'pedido nao encontrado'; end if;
  if s.estado <> 'aberta' then raise exception 'este pedido ja foi atendido ou cancelado'; end if;

  select legal_unit_id, nome into _legal, _nome from public.m4_unidades where id = s.unidade_id;
  if not (public.has_role(_uid, 'admin'::public.app_role) or public.legal_pode_conferir(_uid, _legal)) then
    raise exception 'so quem confere contratos desta unidade no M4 Acordo atende o pedido';
  end if;

  select unidade_id into _cu from public.legal_contratos where id = _contrato_id;
  if _cu is distinct from s.unidade_id then
    raise exception 'o contrato escolhido nao e desta unidade';
  end if;

  update public.m4_solicitacoes_acordo
     set estado = 'atendida', contrato_id = _contrato_id, atendida_por = _uid, atendida_em = now()
   where id = _id;

  select nome into _sub from public.m4_acordo_subcategorias where key = s.subcategoria;
  insert into public.finance_notifications (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (s.pedido_por, 'solicitacao_atendida', 'O M4 Acordo atendeu seu pedido',
          coalesce(_nome, 'Unidade') || ' · ' || coalesce(_sub, s.subcategoria) || ': o contrato já está no Acordo.',
          'solicitacao_acordo', s.id, _legal);
end $$;
revoke execute on function public.m4_solicitacao_atender(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.m4_solicitacao_atender(uuid, uuid, uuid) to service_role;

-- ── Aviso no sino do Acordo para a direção quando chega um pedido ─────────────────────────────
create or replace function public.m4_solicitacao_avisar() returns trigger
language plpgsql security definer set search_path to 'public'
as $$
declare _legal text; _nome text; _sub text; _quem text;
begin
  select legal_unit_id, nome into _legal, _nome from public.m4_unidades where id = new.unidade_id;
  select nome into _sub from public.m4_acordo_subcategorias where key = new.subcategoria;
  select coalesce(nullif(btrim(p.display_name), ''), 'Alguém do M4') into _quem from public.profiles p where p.id = new.pedido_por;
  insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  select r.user_id, 'solicitacao_acordo', 'Pedido ao M4 Acordo · ' || coalesce(_sub, new.subcategoria),
         coalesce(_quem, 'Alguém do M4') || ' pediu para ' || coalesce(_nome, 'a unidade') || ': ' || new.assunto,
         'solicitacao_acordo', new.id, _legal
    from public.user_roles r join public.profiles p on p.id = r.user_id
   where r.role = 'diretor'::public.app_role and p.status = 'approved';
  return new;
end $$;
revoke execute on function public.m4_solicitacao_avisar() from public, anon, authenticated;
grant execute on function public.m4_solicitacao_avisar() to service_role;
drop trigger if exists m4_solicitacoes_acordo_avisar on public.m4_solicitacoes_acordo;
create trigger m4_solicitacoes_acordo_avisar after insert on public.m4_solicitacoes_acordo
  for each row execute function public.m4_solicitacao_avisar();
