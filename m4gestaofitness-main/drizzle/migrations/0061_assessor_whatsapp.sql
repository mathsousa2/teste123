-- ════════════════════════════════════════════════════════════════════════
-- 0061 — Assessor do WhatsApp: a equipe M4 marca, consulta, remarca e cancela
-- compromissos na agenda do Google conversando com um número próprio.
--
-- Decisões (07/10/2026, Gustavo): só a equipe usa (lista fechada de números);
-- tudo cai numa agenda da conta Google do Gustavo; número de WhatsApp próprio,
-- separado do Care; primeira versão marca, consulta, remarca/cancela e lembra.
--
-- 🔴 O modelo de linguagem NUNCA escreve na agenda. Ele só PROPÕE (uma linha em
-- `assessor_pendencias`); quem executa é o código, e só depois de a pessoa
-- responder «sim» — atestar é ato de pessoa (CLAUDE.md §9).
--
-- Permissão (banco.md 4.1/4.2): toda tabela nasce alcançável por `anon` e
-- `authenticated` pelos DEFAULT PRIVILEGES — revogar as DUAS metades, RLS
-- sempre. O webhook e o cron escrevem com `service_role`; o admin aprovado lê
-- tudo pela tela e escreve só a lista de números e a configuração.
--
-- O refresh token do Google vive no Vault (como a Secret Key do EVO, 0037):
-- `assessor_config.google_secret_id` é só o ponteiro. As duas funções que
-- tocam o Vault são só de `service_role` — o navegador não as alcança.
--
-- Reversível: `drop table` das seis tabelas e `drop function` das duas; o
-- segredo `assessor_google_refresh_token` sai do Vault à parte. Nenhum dado
-- existente é tocado.
-- ════════════════════════════════════════════════════════════════════════

-- ── Quem pode falar com o assessor ─────────────────────────────────────────
-- `telefone` só dígitos, com DDI (o `from` da Meta vem assim: 5511999998888).
-- `papel`: 'dono' vê os títulos da agenda e mexe em qualquer compromisso que o
-- assessor criou; 'equipe' vê só ocupado/livre e mexe só no que ela marcou.
-- `wa_id`: o `from` exatamente como a Meta entregou na última mensagem — muito
-- celular do Brasil chega SEM o nono dígito; o lembrete vai para esta forma.
create table if not exists public.assessor_numeros (
  id          uuid primary key default gen_random_uuid(),
  telefone    text not null unique check (telefone ~ '^[0-9]{10,15}$'),
  nome        text not null check (btrim(nome) <> ''),
  papel       text not null default 'equipe' check (papel in ('dono', 'equipe')),
  ativo       boolean not null default true,
  wa_id       text,
  criado_em   timestamptz not null default now(),
  criado_por  uuid
);

-- ── Toda mensagem que entra e sai ──────────────────────────────────────────
-- `wamid` único: a Meta reentrega o mesmo webhook quando não recebe 200 a
-- tempo — a segunda entrega bate no unique e não é processada de novo.
-- Mensagem de número não autorizado fica registrada como 'ignorada', sem texto.
create table if not exists public.assessor_mensagens (
  id         uuid primary key default gen_random_uuid(),
  wamid      text unique,
  telefone   text not null,
  direcao    text not null check (direcao in ('entrada', 'saida')),
  tipo       text not null default 'texto',
  texto      text,
  estado     text not null check (estado in
               ('recebida', 'respondida', 'ignorada', 'erro', 'enviada', 'falhou')),
  erro       text,
  criado_em  timestamptz not null default now()
);
create index if not exists assessor_mensagens_telefone_criado_em
  on public.assessor_mensagens (telefone, criado_em desc);

-- ── O que o assessor propôs e espera o «sim» ───────────────────────────────
-- Uma só aguardando por telefone: proposta nova SUBSTITUI a anterior.
create table if not exists public.assessor_pendencias (
  id            uuid primary key default gen_random_uuid(),
  telefone      text not null,
  acao          text not null check (acao in ('criar', 'remarcar', 'cancelar')),
  dados         jsonb not null,
  resumo        text not null,
  estado        text not null default 'aguardando' check (estado in
                  ('aguardando', 'confirmada', 'descartada', 'substituida', 'expirada', 'falhou')),
  erro          text,
  criado_em     timestamptz not null default now(),
  expira_em     timestamptz not null,
  resolvida_em  timestamptz
);
create unique index if not exists assessor_pendencias_uma_aguardando
  on public.assessor_pendencias (telefone) where estado = 'aguardando';

-- ── Os compromissos que o assessor criou ───────────────────────────────────
-- Só estes podem ser remarcados ou cancelados pelo WhatsApp; o resto da agenda
-- o assessor só lê. Cancelar não apaga a linha: marca `cancelado_em`.
-- Lembrete: `lembrete_resolvido_em` é gravado ANTES do envio (reivindica a
-- linha contra duas execuções do cron); `lembrete_resultado` depois. Resolvido
-- sem resultado = o envio caiu no meio — «não sei», não «enviado» (§3).
-- Remarcar zera os três: o horário novo merece lembrete novo.
create table if not exists public.assessor_compromissos (
  id                     uuid primary key default gen_random_uuid(),
  google_event_id        text not null,
  calendar_id            text not null,
  titulo                 text not null,
  inicio                 timestamptz not null,
  fim                    timestamptz not null check (fim > inicio),
  local                  text,
  criado_por_telefone    text not null,
  lembrete_minutos       integer check (lembrete_minutos is null or lembrete_minutos between 5 and 10080),
  lembrete_resolvido_em  timestamptz,
  lembrete_resultado     text check (lembrete_resultado in ('enviado', 'numero_inativo', 'falhou', 'passou')),
  lembrete_erro          text,
  cancelado_em           timestamptz,
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now(),
  unique (calendar_id, google_event_id)
);
create index if not exists assessor_compromissos_lembrete_pendente
  on public.assessor_compromissos (inicio)
  where cancelado_em is null and lembrete_resolvido_em is null and lembrete_minutos is not null;

-- ── Configuração: uma linha só ─────────────────────────────────────────────
create table if not exists public.assessor_config (
  id                       boolean primary key default true check (id),
  google_email             text,
  google_secret_id         uuid,
  calendar_id              text not null default 'primary',
  calendar_nome            text,
  lembrete_padrao_minutos  integer not null default 30
                             check (lembrete_padrao_minutos between 5 and 10080),
  conectado_em             timestamptz,
  conectado_por            uuid,
  atualizado_em            timestamptz not null default now()
);
insert into public.assessor_config (id) values (true) on conflict (id) do nothing;

-- ── O «state» do OAuth do Google ───────────────────────────────────────────
-- Guarda o HASH do state, nunca o state. Usado uma vez (`usado_em`), vale 10 min.
create table if not exists public.assessor_oauth_estados (
  estado_hash  text primary key,
  user_id      uuid not null,
  criado_em    timestamptz not null default now(),
  expira_em    timestamptz not null,
  usado_em     timestamptz
);

-- ── Permissão: as duas metades, RLS em todas ───────────────────────────────
alter table public.assessor_numeros        enable row level security;
alter table public.assessor_mensagens      enable row level security;
alter table public.assessor_pendencias     enable row level security;
alter table public.assessor_compromissos   enable row level security;
alter table public.assessor_config         enable row level security;
alter table public.assessor_oauth_estados  enable row level security;

revoke all on table public.assessor_numeros        from public, anon, authenticated;
revoke all on table public.assessor_mensagens      from public, anon, authenticated;
revoke all on table public.assessor_pendencias     from public, anon, authenticated;
revoke all on table public.assessor_compromissos   from public, anon, authenticated;
revoke all on table public.assessor_config         from public, anon, authenticated;
revoke all on table public.assessor_oauth_estados  from public, anon, authenticated;

grant select, insert, update, delete on table public.assessor_numeros        to service_role;
grant select, insert, update, delete on table public.assessor_mensagens      to service_role;
grant select, insert, update, delete on table public.assessor_pendencias     to service_role;
grant select, insert, update, delete on table public.assessor_compromissos   to service_role;
grant select, insert, update, delete on table public.assessor_config         to service_role;
grant select, insert, update, delete on table public.assessor_oauth_estados  to service_role;

-- O admin aprovado lê pela tela e mantém a lista de números e a configuração.
-- Ninguém apaga pela API: desativar um número é `ativo = false`.
create policy "assessor_numeros admin" on public.assessor_numeros
  for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select, insert, update on table public.assessor_numeros to authenticated;

create policy "assessor_config admin" on public.assessor_config
  for all to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))
  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select, update on table public.assessor_config to authenticated;

create policy "assessor_mensagens admin le" on public.assessor_mensagens
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_mensagens to authenticated;

create policy "assessor_pendencias admin le" on public.assessor_pendencias
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_pendencias to authenticated;

create policy "assessor_compromissos admin le" on public.assessor_compromissos
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select on table public.assessor_compromissos to authenticated;

-- `assessor_oauth_estados`: só `service_role`, nenhuma policy de propósito.

-- ── O refresh token no Vault ───────────────────────────────────────────────
-- Pergunta «o segredo EXISTE?», não «o ponteiro é nulo?» — a lição da 0037.
create or replace function public.assessor_google_guardar(
  _refresh_token text, _email text, _user_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'vault', 'extensions'
as $function$
declare v_id uuid;
begin
  if _refresh_token is null or btrim(_refresh_token) = '' then
    raise exception 'refresh token vazio';
  end if;

  select c.google_secret_id into v_id
    from public.assessor_config c
   where c.id
     and exists (select 1 from vault.secrets s where s.id = c.google_secret_id);

  if v_id is null then
    select s.id into v_id from vault.secrets s
     where s.name = 'assessor_google_refresh_token';
    if v_id is null then
      v_id := vault.create_secret(_refresh_token, 'assessor_google_refresh_token',
                'Refresh token do Google Agenda usado pelo assessor do WhatsApp');
    else
      perform vault.update_secret(v_id, _refresh_token);
    end if;
  else
    perform vault.update_secret(v_id, _refresh_token);
  end if;

  insert into public.assessor_config (id, google_email, google_secret_id, conectado_em, conectado_por, atualizado_em)
  values (true, _email, v_id, now(), _user_id, now())
  on conflict (id) do update
    set google_email = _email, google_secret_id = v_id,
        conectado_em = now(), conectado_por = _user_id, atualizado_em = now();
end $function$;

create or replace function public.assessor_google_token()
 returns text
 language sql
 stable
 security definer
 set search_path to 'public', 'vault', 'extensions'
as $function$
  select d.decrypted_secret
    from public.assessor_config c
    join vault.decrypted_secrets d on d.id = c.google_secret_id
   where c.id
   limit 1;
$function$;

revoke execute on function public.assessor_google_guardar(text, text, uuid) from public, anon, authenticated;
revoke execute on function public.assessor_google_token()                  from public, anon, authenticated;
grant  execute on function public.assessor_google_guardar(text, text, uuid) to service_role;
grant  execute on function public.assessor_google_token()                  to service_role;
