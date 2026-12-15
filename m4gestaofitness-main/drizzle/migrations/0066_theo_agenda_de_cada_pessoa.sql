-- ════════════════════════════════════════════════════════════════════════
-- 0066 — Théo: cada pessoa conecta a PRÓPRIA agenda do Google; recado e
-- convite liberados por pessoa.
--
-- Decisões (08/10/2026, Gustavo): as pessoas da equipe usam conta
-- @m4gestaofitness.com.br (o app do Google fica «Interno», sem verificação);
-- a pessoa conecta pelo WhatsApp («conectar minha agenda» → link de uso único,
-- 10 min, sem login no M4); quem pode mandar recado e convite a outras pessoas
-- é escolhido por pessoa no painel — começa desligado (o dono sempre pode).
--
-- O que muda no banco, tudo ACRESCENTANDO (banco.md §4.3):
--   1) `assessor_numeros.pode_avisar` — a chave do painel.
--   2) `assessor_google_contas` — a conta de cada pessoa. O refresh token vai
--      para o Vault; aqui fica só o ponteiro. A agenda guardada é o E-MAIL da
--      conta (o id da agenda principal no Google), nunca «primary»: assim o id
--      é único entre pessoas e `assessor_lembretes_google` / as chaves de aviso
--      não colidem.
--   3) `assessor_oauth_estados` aceita um state de PESSOA (telefone, sem
--      usuário do M4): `user_id` deixa de ser obrigatório, e um dos dois tem
--      de existir. O código no ar só grava com `user_id` — continua valendo.
--   4) `assessor_compromissos.conta_telefone` — de qual conta é o compromisso
--      (nula = a agenda compartilhada do M4, como até hoje).
--   5) Duas funções do Vault, só `service_role`, as duas metades revogadas.
--
-- Reversível enquanto ninguém conectar: `drop` da tabela e das funções, e as
-- colunas novas saem (depois do merge do código que para de lê-las).
-- ════════════════════════════════════════════════════════════════════════

-- 1) Recado e convite por pessoa
alter table public.assessor_numeros
  add column if not exists pode_avisar boolean not null default false;

-- 2) A conta Google de cada pessoa
create table if not exists public.assessor_google_contas (
  telefone        text primary key,
  email           text not null,
  secret_id       uuid not null,
  calendar_id     text not null,
  escopos         text[] not null default '{}',
  conectado_em    timestamptz not null default now(),
  desconectado_em timestamptz,
  atualizado_em   timestamptz not null default now()
);

alter table public.assessor_google_contas enable row level security;
revoke all on table public.assessor_google_contas from public, anon, authenticated;
grant select, insert, update, delete on table public.assessor_google_contas to service_role;
-- O admin vê quem conectou e com qual e-mail — nunca o ponteiro do segredo.
create policy "assessor_google_contas admin le" on public.assessor_google_contas
  for select to authenticated
  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));
grant select (telefone, email, calendar_id, escopos, conectado_em, desconectado_em, atualizado_em)
  on table public.assessor_google_contas to authenticated;

-- 3) O state do OAuth de uma pessoa (pelo WhatsApp)
alter table public.assessor_oauth_estados alter column user_id drop not null;
alter table public.assessor_oauth_estados add column if not exists telefone text;
alter table public.assessor_oauth_estados drop constraint if exists assessor_oauth_estados_de_quem_check;
alter table public.assessor_oauth_estados
  add constraint assessor_oauth_estados_de_quem_check check (user_id is not null or telefone is not null);

-- 4) De qual conta é o compromisso
alter table public.assessor_compromissos
  add column if not exists conta_telefone text;

-- 5) O refresh token de cada pessoa no Vault
-- Pergunta «o segredo EXISTE?», não «o ponteiro é nulo?» — a lição da 0037, como na 0061.
create or replace function public.assessor_google_guardar_pessoa(
  _telefone text, _refresh_token text, _email text, _escopos text[])
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'vault', 'extensions'
as $function$
declare
  v_id   uuid;
  v_nome text;
begin
  if _refresh_token is null or btrim(_refresh_token) = '' then
    raise exception 'refresh token vazio';
  end if;
  if _telefone is null or _telefone !~ '^[0-9]{10,15}$' then
    raise exception 'telefone inválido';
  end if;
  if _email is null or position('@' in _email) = 0 then
    raise exception 'e-mail inválido';
  end if;
  v_nome := 'assessor_google_pessoa_' || _telefone;

  select g.secret_id into v_id
    from public.assessor_google_contas g
   where g.telefone = _telefone
     and exists (select 1 from vault.secrets s where s.id = g.secret_id);

  if v_id is null then
    select s.id into v_id from vault.secrets s where s.name = v_nome;
    if v_id is null then
      v_id := vault.create_secret(_refresh_token, v_nome,
                'Refresh token do Google de uma pessoa do assessor do WhatsApp');
    else
      perform vault.update_secret(v_id, _refresh_token);
    end if;
  else
    perform vault.update_secret(v_id, _refresh_token);
  end if;

  insert into public.assessor_google_contas
    (telefone, email, secret_id, calendar_id, escopos, conectado_em, desconectado_em, atualizado_em)
  values (_telefone, lower(_email), v_id, lower(_email), coalesce(_escopos, '{}'), now(), null, now())
  on conflict (telefone) do update
    set email = excluded.email, secret_id = v_id, calendar_id = excluded.calendar_id,
        escopos = excluded.escopos, conectado_em = now(), desconectado_em = null, atualizado_em = now();
end $function$;

create or replace function public.assessor_google_token_pessoa(_telefone text)
 returns text
 language sql
 stable
 security definer
 set search_path to 'public', 'vault', 'extensions'
as $function$
  select d.decrypted_secret
    from public.assessor_google_contas g
    join vault.decrypted_secrets d on d.id = g.secret_id
   where g.telefone = _telefone
     and g.desconectado_em is null
   limit 1;
$function$;

revoke execute on function public.assessor_google_guardar_pessoa(text, text, text, text[]) from public, anon, authenticated;
revoke execute on function public.assessor_google_token_pessoa(text)                        from public, anon, authenticated;
grant  execute on function public.assessor_google_guardar_pessoa(text, text, text, text[]) to service_role;
grant  execute on function public.assessor_google_token_pessoa(text)                        to service_role;
