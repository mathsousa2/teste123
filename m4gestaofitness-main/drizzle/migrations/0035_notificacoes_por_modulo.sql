-- 0035 — o sino do M4 Finance e o do M4 Legal.
--
-- Decisão do Gustavo em 08/09: **cada módulo com as suas notificações**, e não
-- uma tabela compartilhada. O M4 Care já tem a dele (`care_notifications`);
-- estas duas seguem a mesma forma, com duas diferenças deliberadas.
--
-- ⚠️ CUSTO DA ESCOLHA, dito para não virar surpresa: o fluxo de correção
-- ATRAVESSA dois módulos — o Legal pede, o Finance decide. Com tabela por
-- módulo, o pedido escreve em `finance_notifications` e a resposta escreve em
-- `legal_notificacoes`. Uma tabela só resolveria com uma escrita; duas é o
-- preço de cada módulo ser dono do seu sino.
--
-- ── DIFERENÇA 1: quem escreve ────────────────────────────────────────────
-- 🔴 O `notify()` do Care roda NO CLIENTE (`src/lib/care/notifications.ts`) e
-- insere direto, porque a RLS de lá permite insert. Isso quer dizer que
-- qualquer pessoa autenticada pode pôr um aviso no sino de qualquer outra.
-- Num alerta de máquina o estrago é pequeno. Aqui o aviso diz «o M4 Legal
-- pediu que você corrija dado financeiro» — e um aviso forjado desses faz
-- alguém abrir uma tela de decisão sobre dinheiro.
-- Por isso: NENHUMA policy de insert. Quem escreve são as funções
-- `security definer` abaixo, no mesmo ato que cria o fato.
--
-- ── DIFERENÇA 2: para onde o aviso leva ──────────────────────────────────
-- O Care tem `link_machine_id` e `link_occurrence_id` — uma coluna por tipo de
-- destino, o que faz cada destino novo custar uma migration. Aqui é
-- `alvo_tipo` + `alvo_id`: o banco guarda O QUE é, e a tela decide PARA ONDE
-- levar. Rota que muda fica no código, onde ela já mora.

create table if not exists public.finance_notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  tipo        text not null,
  titulo      text not null,
  corpo       text,
  -- O que o aviso aponta. `alvo_id` sem `alvo_tipo` é um id sem sentido.
  alvo_tipo   text,
  alvo_id     uuid,
  unit_id     text,
  lida_em     timestamptz,
  criada_em   timestamptz not null default now(),
  constraint finance_notif_alvo_completo check (
    (alvo_tipo is null and alvo_id is null) or (alvo_tipo is not null and alvo_id is not null)
  )
);

create table if not exists public.legal_notificacoes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  tipo        text not null,
  titulo      text not null,
  corpo       text,
  alvo_tipo   text,
  alvo_id     uuid,
  unit_id     text,
  lida_em     timestamptz,
  criada_em   timestamptz not null default now(),
  constraint legal_notif_alvo_completo check (
    (alvo_tipo is null and alvo_id is null) or (alvo_tipo is not null and alvo_id is not null)
  )
);

-- O sino pergunta «tenho não lidas?» a cada abertura. Sem índice, isso varre a
-- tabela inteira de todo mundo.
create index if not exists finance_notifications_minhas
  on public.finance_notifications (user_id, lida_em, criada_em desc);
create index if not exists legal_notificacoes_minhas
  on public.legal_notificacoes (user_id, lida_em, criada_em desc);

-- 🔴 §4.2 — RLS nasce desligado, e tabela não tem corpo onde se defender.
alter table public.finance_notifications enable row level security;
alter table public.legal_notificacoes    enable row level security;

-- Cada pessoa lê e marca como lida APENAS as suas. Sem policy de INSERT:
-- ninguém escreve no sino de ninguém pela API.
drop policy if exists finance_notifications_minhas_leitura on public.finance_notifications;
create policy finance_notifications_minhas_leitura
  on public.finance_notifications for select using (user_id = auth.uid());

drop policy if exists finance_notifications_marcar_lida on public.finance_notifications;
create policy finance_notifications_marcar_lida
  on public.finance_notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists legal_notificacoes_minhas_leitura on public.legal_notificacoes;
create policy legal_notificacoes_minhas_leitura
  on public.legal_notificacoes for select using (user_id = auth.uid());

drop policy if exists legal_notificacoes_marcar_lida on public.legal_notificacoes;
create policy legal_notificacoes_marcar_lida
  on public.legal_notificacoes for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());


-- ── AS TRÊS FUNÇÕES DA 0034 GANHAM O AVISO ───────────────────────────────
-- ⚠️ `CREATE OR REPLACE` com a MESMA assinatura preserva a ACL (§4.3). Mesmo
-- assim as concessões são repetidas no fim — «confira mesmo assim».
--
-- ⭐ O aviso nasce no MESMO ato que cria o fato. Não há janela em que o pedido
-- exista e ninguém tenha sido avisado, e não há como avisar sem que o fato
-- exista.

create or replace function public.legal_correcao_pedir(
  _contrato_id uuid,
  _alvo text,
  _resumo jsonb
) returns uuid
language plpgsql security definer set search_path to 'public'
as $$
declare _uid uuid; _unit text; _id uuid; _quem text; _cadeia text;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;

  _unit := public.legal_unidade_do_contrato(_contrato_id);
  if _unit is null then raise exception 'contrato nao encontrado'; end if;

  if not public.legal_pode_conferir(_uid, _unit) then
    raise exception 'so quem confere nesta unidade pode pedir correcao do cadastro';
  end if;

  if _alvo not in ('aluguel','vigencia','escalonamento') then
    raise exception 'alvo desconhecido: %', _alvo;
  end if;

  if exists (select 1 from public.legal_correcoes_pedidas
              where contrato_id = _contrato_id and alvo = _alvo and estado = 'pendente') then
    raise exception 'ja existe um pedido aberto para isto, esperando a direcao do Finance';
  end if;

  insert into public.legal_correcoes_pedidas (contrato_id, unit_id, alvo, resumo, pedido_por)
  values (_contrato_id, _unit, _alvo, _resumo, _uid)
  returning id into _id;

  select coalesce(nullif(btrim(p.display_name), ''), p.email, 'alguem do M4 Legal')
    into _quem from public.profiles p where p.id = _uid;
  -- ⚠️ `legal_contratos` NÃO tem coluna `label` — quase escrevi isso, e o erro
  -- só apareceria quando alguém clicasse, porque plpgsql não planeja o corpo na
  -- criação. A cascata é a mesma do app (`contratos.functions.ts:410`):
  -- identificador → titulo → um genérico.
  select coalesce(nullif(btrim(c.identificador), ''), nullif(btrim(c.titulo), ''), 'um contrato')
    into _cadeia from public.legal_contratos c where c.id = _contrato_id;

  -- Um aviso por diretor. Conta aprovada só: quem está suspenso ou esperando
  -- aprovacao nao deve receber tarefa.
  insert into public.finance_notifications (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  select r.user_id,
         'correcao_pedida',
         'O M4 Legal pediu uma correcao de cadastro',
         _quem || ' leu ' || _cadeia || ' e encontrou o cadastro diferente do contrato.',
         'correcao_pedida', _id, _unit
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
   where r.role = 'diretor'::public.app_role
     and p.status = 'approved';

  return _id;
end $$;


create or replace function public.legal_correcao_devolver(
  _pedido_id uuid,
  _motivo text
) returns void
language plpgsql security definer set search_path to 'public'
as $$
declare _uid uuid; _pedido public.legal_correcoes_pedidas; _quem text;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;

  if not public.has_role(_uid, 'diretor'::public.app_role) then
    raise exception 'so a direcao do M4 Finance pode decidir um pedido de correcao';
  end if;

  if _motivo is null or length(btrim(_motivo)) < 12 then
    raise exception 'diga por que esta errado — o Legal conferiu isto olhando o contrato';
  end if;

  update public.legal_correcoes_pedidas
     set estado = 'devolvida', motivo = btrim(_motivo),
         decidido_por = _uid, decidido_em = now()
   where id = _pedido_id and estado = 'pendente'
  returning * into _pedido;

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;

  select coalesce(nullif(btrim(p.display_name), ''), p.email, 'a direcao do M4 Finance')
    into _quem from public.profiles p where p.id = _uid;

  -- Avisa QUEM PEDIU, no sino do módulo dele. O motivo vai no corpo: sem ele a
  -- pessoa reabre o contrato e chega na mesma conclusão.
  insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (_pedido.pedido_por, 'correcao_devolvida',
          'A direcao do M4 Finance devolveu seu pedido',
          _quem || ': ' || btrim(_motivo),
          'correcao_pedida', _pedido.id, _pedido.unit_id);
end $$;


create or replace function public.legal_correcao_marcar_aplicada(
  _pedido_id uuid,
  _correcao_id uuid
) returns void
language plpgsql security definer set search_path to 'public'
as $$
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
   where id = _pedido_id and estado = 'pendente'
  returning * into _pedido;

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;

  select coalesce(nullif(btrim(p.display_name), ''), p.email, 'a direcao do M4 Finance')
    into _quem from public.profiles p where p.id = _uid;

  insert into public.legal_notificacoes (user_id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id)
  values (_pedido.pedido_por, 'correcao_aplicada',
          'A direcao do M4 Finance corrigiu o cadastro',
          _quem || ' aplicou a correcao que voce pediu. O cadastro e o contrato agora dizem a mesma coisa.',
          'correcao_pedida', _pedido.id, _pedido.unit_id);
end $$;


-- 🔴 §4.1 — as duas metades, repetidas mesmo com a assinatura igual.
revoke execute on function public.legal_correcao_pedir(uuid, text, jsonb) from public, anon;
revoke execute on function public.legal_correcao_devolver(uuid, text) from public, anon;
revoke execute on function public.legal_correcao_marcar_aplicada(uuid, uuid) from public, anon;
grant execute on function public.legal_correcao_pedir(uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.legal_correcao_devolver(uuid, text) to authenticated, service_role;
grant execute on function public.legal_correcao_marcar_aplicada(uuid, uuid) to authenticated, service_role;
