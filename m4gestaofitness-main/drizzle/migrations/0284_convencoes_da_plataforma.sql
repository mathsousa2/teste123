-- 0284 · Convenções coletivas: LISTA ÚNICA da plataforma, por ESTADO e por CARGO (D-57, 14/12/2026).
--
-- Por quê: as convenções que as academias seguem são ESTADUAIS e assinadas pelo Sindicato das Academias (SEEAATESP):
-- Sindesporte × SEEAATESP (demais funcionários) e Sinpefesp/Fepefi × SEEAATESP (profissional de educação física).
-- Não é dado de cada academia nem de cada cliente: é dado público, guardado UMA vez. O que decide qual vale para uma
-- pessoa é o CARGO dela e o ESTADO da academia — «dependendo do estado que formos entrar a convenção muda» (Gustavo).
--
-- Só ACRESCENTA: nada se apaga, nenhuma coluna sai. As tabelas de 0282/0283 continuam (vazias); a de academia
-- (m4_convencao_unidades) fica sem uso.
--   - m4_convencoes.empresa_id passa a aceitar vazio: vazio = convenção DA PLATAFORMA (vale para todos os clientes).
--   - m4_convencoes.uf: o estado onde a convenção vale. Convenção da plataforma precisa de estado.
--   - m4_convencao_cargos: quais cargos seguem cada convenção. Desligar não apaga: grava desligado_em.
--   - Ler: qualquer conta aprovada. Escrever: só quem administra a plataforma (admin), pela própria sessão —
--     assim o gatilho da 0283 grava quem conferiu.

alter table public.m4_convencoes alter column empresa_id drop not null;
alter table public.m4_convencao_clausulas alter column empresa_id drop not null;

alter table public.m4_convencoes add column if not exists uf text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'm4_convencoes_uf_check') then
    alter table public.m4_convencoes add constraint m4_convencoes_uf_check check (uf is null or uf ~ '^[A-Z]{2}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'm4_convencoes_plataforma_tem_uf') then
    alter table public.m4_convencoes add constraint m4_convencoes_plataforma_tem_uf check (empresa_id is not null or uf is not null);
  end if;
end $$;
comment on column public.m4_convencoes.empresa_id is 'Vazio = convenção da plataforma (lista única, vale para todos os clientes no estado uf).';
comment on column public.m4_convencoes.uf is 'Estado onde a convenção vale (sigla, ex.: SP).';

-- ─────────────── quais cargos seguem cada convenção ───────────────
create table if not exists public.m4_convencao_cargos (
  id uuid primary key default gen_random_uuid(),
  convencao_id uuid not null references public.m4_convencoes(id),
  cargo text not null references public.m4_cargos(key),
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  desligado_em timestamptz
);
create unique index if not exists m4_convencao_cargos_unico
  on public.m4_convencao_cargos (convencao_id, cargo) where desligado_em is null;

-- Desligar é a única mudança aceita (e não volta atrás); religar = linha nova.
create or replace function public.m4_convencao_cargos_guarda()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.desligado_em := null;
    if not exists (select 1 from public.m4_convencoes c where c.id = new.convencao_id and c.empresa_id is null) then
      raise exception 'só convenção da plataforma se liga a cargo';
    end if;
    return new;
  end if;
  if new.convencao_id <> old.convencao_id or new.cargo <> old.cargo or new.criado_por is distinct from old.criado_por
     or new.criado_em <> old.criado_em then
    raise exception 'a ligação não se reescreve: desligue e ligue de novo';
  end if;
  if old.desligado_em is not null then
    raise exception 'esta ligação já foi desligada';
  end if;
  return new;
end $$;
revoke execute on function public.m4_convencao_cargos_guarda() from public, anon, authenticated;
grant execute on function public.m4_convencao_cargos_guarda() to service_role;
drop trigger if exists m4_convencao_cargos_guarda on public.m4_convencao_cargos;
create trigger m4_convencao_cargos_guarda before insert or update on public.m4_convencao_cargos
  for each row execute function public.m4_convencao_cargos_guarda();

-- ─────────────── acesso ───────────────
alter table public.m4_convencao_cargos enable row level security;
revoke all on public.m4_convencao_cargos from public, anon, authenticated;
grant select, insert, update on public.m4_convencao_cargos to authenticated;
grant all on public.m4_convencao_cargos to service_role;

drop policy if exists m4_convencao_cargos_ler on public.m4_convencao_cargos;
create policy m4_convencao_cargos_ler on public.m4_convencao_cargos for select to authenticated
  using (public.is_approved(auth.uid()));
drop policy if exists m4_convencao_cargos_registrar on public.m4_convencao_cargos;
create policy m4_convencao_cargos_registrar on public.m4_convencao_cargos for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and criado_por = auth.uid());
drop policy if exists m4_convencao_cargos_desligar on public.m4_convencao_cargos;
create policy m4_convencao_cargos_desligar on public.m4_convencao_cargos for update to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Convenção e cláusula DA PLATAFORMA (empresa_id vazio). As policies de cliente (0282) continuam para as de cliente:
-- m4_mesmo_cliente/m4_admin_cliente com empresa vazia não dão acesso, então as duas famílias não se misturam.
do $$
declare t text;
begin
  foreach t in array array['m4_convencoes', 'm4_convencao_clausulas'] loop
    execute format('drop policy if exists %I on public.%I', t || '_plataforma_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using (empresa_id is null and public.is_approved(auth.uid()))', t || '_plataforma_ler', t);
    execute format('drop policy if exists %I on public.%I', t || '_plataforma_registrar', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (empresa_id is null and public.has_role(auth.uid(), ''admin''::public.app_role) and criado_por = auth.uid())', t || '_plataforma_registrar', t);
    execute format('drop policy if exists %I on public.%I', t || '_plataforma_corrigir', t);
    execute format('create policy %I on public.%I for update to authenticated using (empresa_id is null and public.has_role(auth.uid(), ''admin''::public.app_role)) with check (empresa_id is null and public.has_role(auth.uid(), ''admin''::public.app_role))', t || '_plataforma_corrigir', t);
  end loop;
end $$;
-- Sem policy de delete: ninguém apaga.
