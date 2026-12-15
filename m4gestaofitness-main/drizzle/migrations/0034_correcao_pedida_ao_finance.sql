-- 0034 — o Legal PEDE, a direção do Finance decide.
--
-- Depende da 0033 (o valor 'diretor' no enum) e não pode ser fundida com ela:
-- ver o comentário de lá.
--
-- O QUE MUDA NO MUNDO: hoje quem confere no M4 Legal clica «Corrigir cadastro»
-- e `aplicarCorrecao` escreve direto em `extras`, a tabela do M4 Finance. As
-- guardas existentes são todas sobre a PROVA — campo conferido, trecho com ≥12
-- caracteres, valor não corrigido à mão — e NENHUMA sobre a AUTORIDADE.
-- Ninguém do Finance fica sabendo.
--
-- ⭐ O pedido guarda o RETRATO da divergência para a decisão; `legal_correcoes`
-- continua sendo a verdade do que foi APLICADO. São coisas diferentes, e é por
-- isso que não estendi aquela tabela: `aplicado_por` é NOT NULL e `aplicado_em`
-- tem default — uma linha pendente nasceria carimbada como aplicada.
--
-- ⭐ E a separação vira segurança: aprovar NÃO grava o retrato. Ao aprovar, o
-- `aplicarCorrecao` roda de novo, do zero, com todas as guardas de prova. Se o
-- dado mudou entre o pedido e a decisão, ele recusa em vez de aplicar algo que
-- ninguém mais está vendo.

create table if not exists public.legal_correcoes_pedidas (
  id            uuid primary key default gen_random_uuid(),
  contrato_id   uuid not null references public.legal_contratos(id) on delete cascade,
  unit_id       text not null,
  -- O mesmo vocabulário de `legal_correcoes.alvo`, e a mesma trava.
  alvo          text not null check (alvo in ('aluguel','vigencia','escalonamento')),
  -- O que cada lado dizia NO MOMENTO DO PEDIDO — para o diretor decidir vendo
  -- o que o Legal viu. Não é fonte de verdade: é retrato.
  resumo        jsonb not null,
  pedido_por    uuid not null,
  pedido_em     timestamptz not null default now(),
  estado        text not null default 'pendente'
                check (estado in ('pendente','aplicada','devolvida')),
  decidido_por  uuid,
  decidido_em   timestamptz,
  -- 🔴 Devolver EXIGE motivo, com mínimo de caracteres — igual ao que
  -- `legal_devolucoes` já faz com documento devolvido. Devolução sem motivo
  -- devolve o trabalho, não a informação: quem recebe confere de novo e chega
  -- na mesma conclusão.
  motivo        text,
  -- Aponta para a linha de `legal_correcoes` quando aplicada. É o elo entre o
  -- pedido e o que de fato aconteceu.
  correcao_id   uuid references public.legal_correcoes(id) on delete set null,

  constraint devolvida_tem_motivo check (
    estado <> 'devolvida' or (motivo is not null and length(btrim(motivo)) >= 12)
  ),
  constraint decidida_tem_quem check (
    estado = 'pendente' or (decidido_por is not null and decidido_em is not null)
  )
);

-- Um pedido aberto por vez para o mesmo alvo da mesma cadeia. Sem isto, clicar
-- duas vezes cria duas filas para a mesma coisa, e o diretor decide a mesma
-- divergência duas vezes com resultados possivelmente diferentes.
create unique index if not exists legal_correcoes_pedidas_uma_aberta
  on public.legal_correcoes_pedidas (contrato_id, alvo)
  where estado = 'pendente';

create index if not exists legal_correcoes_pedidas_pendentes
  on public.legal_correcoes_pedidas (estado, pedido_em desc);

-- 🔴 §4.2 — RLS nasce DESLIGADO, e tabela não tem corpo onde se defender.
alter table public.legal_correcoes_pedidas enable row level security;

-- Leitura: quem pode conferir naquela unidade (é quem vê a divergência) e a
-- direção do Finance (é quem decide). Sem policy de INSERT/UPDATE/DELETE — a
-- escrita passa só pelas funções `security definer` abaixo.
drop policy if exists legal_correcoes_pedidas_leitura on public.legal_correcoes_pedidas;
create policy legal_correcoes_pedidas_leitura
  on public.legal_correcoes_pedidas for select
  using (
    public.legal_pode_conferir(auth.uid(), unit_id)
    or public.has_role(auth.uid(), 'diretor'::public.app_role)
  );


-- ── PEDIR ────────────────────────────────────────────────────────────────
-- Quem pode pedir é quem pode CONFERIR na unidade: pedir correção é dizer «o
-- contrato diz outra coisa», e essa é a mesma autoridade da conferência.
-- Reuso `legal_pode_conferir`, que já existe desde a 0009 — não invento uma
-- quarta guarda.
create or replace function public.legal_correcao_pedir(
  _contrato_id uuid,
  _alvo text,
  _resumo jsonb
) returns uuid
language plpgsql security definer set search_path to 'public'
as $$
declare _uid uuid; _unit text; _id uuid;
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

  -- A mensagem nomeia o que está no caminho. «Falhou» mandaria a pessoa tentar
  -- de novo; isto manda ela abrir o pedido que já existe.
  if exists (select 1 from public.legal_correcoes_pedidas
              where contrato_id = _contrato_id and alvo = _alvo and estado = 'pendente') then
    raise exception 'ja existe um pedido aberto para isto, esperando a direcao do Finance';
  end if;

  insert into public.legal_correcoes_pedidas (contrato_id, unit_id, alvo, resumo, pedido_por)
  values (_contrato_id, _unit, _alvo, _resumo, _uid)
  returning id into _id;
  return _id;
end $$;


-- ── DEVOLVER ─────────────────────────────────────────────────────────────
create or replace function public.legal_correcao_devolver(
  _pedido_id uuid,
  _motivo text
) returns void
language plpgsql security definer set search_path to 'public'
as $$
declare _uid uuid;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;

  -- 🔴 A guarda de AUTORIDADE, que hoje não existe em lugar nenhum deste fluxo.
  if not public.has_role(_uid, 'diretor'::public.app_role) then
    raise exception 'so a direcao do M4 Finance pode decidir um pedido de correcao';
  end if;

  if _motivo is null or length(btrim(_motivo)) < 12 then
    raise exception 'diga por que esta errado — o Legal conferiu isto olhando o contrato';
  end if;

  update public.legal_correcoes_pedidas
     set estado = 'devolvida', motivo = btrim(_motivo),
         decidido_por = _uid, decidido_em = now()
   where id = _pedido_id and estado = 'pendente';

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;
end $$;


-- ── MARCAR COMO APLICADA ─────────────────────────────────────────────────
-- ⚠️ Ela NÃO aplica: quem aplica é `aplicarCorrecao`, com as guardas de prova.
-- Esta função só fecha o pedido, e existe para que a mudança de estado não
-- possa ser forjada pelo navegador — a tabela não tem policy de escrita.
create or replace function public.legal_correcao_marcar_aplicada(
  _pedido_id uuid,
  _correcao_id uuid
) returns void
language plpgsql security definer set search_path to 'public'
as $$
declare _uid uuid;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado'; end if;
  if not public.has_role(_uid, 'diretor'::public.app_role) then
    raise exception 'so a direcao do M4 Finance pode decidir um pedido de correcao';
  end if;

  update public.legal_correcoes_pedidas
     set estado = 'aplicada', correcao_id = _correcao_id,
         decidido_por = _uid, decidido_em = now()
   where id = _pedido_id and estado = 'pendente';

  if not found then raise exception 'este pedido nao esta mais aberto'; end if;
end $$;


-- 🔴 §4.1 — AS DUAS METADES, sempre. `public` é conceito; `anon` e
-- `authenticated` são papéis NOMEADOS, e este projeto tem
-- ALTER DEFAULT PRIVILEGES concedendo EXECUTE aos dois. Revogar de um não
-- revoga do outro, e toda função nasce alcançável pelo navegador.
revoke execute on function public.legal_correcao_pedir(uuid, text, jsonb) from public, anon;
revoke execute on function public.legal_correcao_devolver(uuid, text) from public, anon;
revoke execute on function public.legal_correcao_marcar_aplicada(uuid, uuid) from public, anon;

-- `authenticated` PRECISA executar: quem chama é a tela, com a sessão da
-- pessoa. A defesa é a guarda no CORPO, não a ausência de grant.
grant execute on function public.legal_correcao_pedir(uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.legal_correcao_devolver(uuid, text) to authenticated, service_role;
grant execute on function public.legal_correcao_marcar_aplicada(uuid, uuid) to authenticated, service_role;


-- ── OS DOIS DIRETORES ────────────────────────────────────────────────────
-- Decidido em 08/09: Gustavo e Lucilene. Por E-MAIL e não por uuid, porque uuid
-- copiado à mão numa migration é o tipo de coisa que ninguém revisa.
-- ⚠️ `where not exists` em vez de `on conflict`: não sei se `user_roles` tem
-- unique em (user_id, role), e supor isso faria a migration falhar no banco.
insert into public.user_roles (user_id, role)
select p.id, 'diretor'::public.app_role
  from public.profiles p
 where lower(btrim(p.email)) in (
         'medeirosmoreiragustavo@gmail.com',
         'lucilenemedeirosmoreira@hotmail.com.br'
       )
   and not exists (
         select 1 from public.user_roles r
          where r.user_id = p.id and r.role = 'diretor'::public.app_role
       );