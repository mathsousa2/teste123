-- ════════════════════════════════════════════════════════════════════════
-- 0053 — `diretor` vira papel PRÓPRIO, e o invariante desce para o DADO.
--
-- 🔴 ESTA MIGRATION REVERTE DUAS DECISÕES ESCRITAS, e isso é de propósito.
--
--    A `0033` (08/09) decidiu «opção C de três: `diretor` é papel ACRESCENTADO,
--    não substituto». A `0052` (hoje, 20h35) construiu em cima disso e exigia
--    que só quem já fosse `admin` pudesse receber o cargo.
--
--    O Gustavo decidiu outra coisa em 09/09: a diretora **vê tudo que o admin
--    vê, menos as chaves de integração**. Isso não é «admin + diretor» — é
--    `diretor` como papel próprio, no nível de admin, menos integrações.
--    Sob esse modelo a exigência da `0052` está errada: ela impede exatamente
--    o caso que ele quer.
--
-- ── E POR QUE O INVARIANTE MUDA DE LUGAR ─────────────────────────────────
--
-- 🔴 A guarda «o último diretor não sai» da `0052` NÃO FUNCIONAVA. Medido:
--    CINCO funções apagam a linha `diretor`, e só a `0052` sabia que ela
--    existe — `change_user_role`, `approve_user`, `approve_user_with_units`,
--    `revoke_user` e `revoke_finance_access` fazem
--    `DELETE FROM user_roles WHERE user_id = target` sem olhar para o cargo.
--
--    O furo era de um clique: com dois diretores, desligo um pelo interruptor
--    (permitido, count=2) e troco o papel do outro no seletor logo acima —
--    o DELETE leva a linha `diretor` junto. Zero diretores, e a guarda nunca
--    roda. Depois disso `legal_correcao_devolver` e
--    `legal_correcao_marcar_aplicada` recusam TODO MUNDO, e nenhuma tela diz
--    por quê.
--
-- ⭐ Guarda espalhada por seis lugares é guarda que falta em pelo menos um.
--    Ela desce para onde o dado está: UM gatilho, que vale para as cinco
--    funções, para esta e para escrita direta.
--
-- ⚠️ E ele é CONSTRAINT TRIGGER DEFERRABLE: a checagem acontece no COMMIT,
--    não a cada statement. Sem isso, `change_user_role` — que apaga tudo e
--    depois insere — quebraria no meio da própria transação legítima.
-- ════════════════════════════════════════════════════════════════════════

-- ── 1. A porta da tabela ─────────────────────────────────────────────────
-- 🔴 Medido em 09/09/2026: a policy «Admins manage user_roles» é ALL para
--    `authenticated` com `has_role(auth.uid(),'admin')`, e o grant de INSERT
--    e DELETE estava de pé. Ou seja: qualquer admin escrevia papel DIRETO
--    pelo navegador, contornando toda função e toda guarda.
-- ⭐ Conferido antes de fechar: NENHUM caminho do cliente escreve nesta
--    tabela com a sessão do usuário. A única escrita direta do código
--    (`team.functions.ts:51-53`) usa `supabaseAdmin`, que é `service_role` e
--    não passa por aqui. Fechar é seguro.
-- §4.1: as duas metades — `public` é conceito, `anon` e `authenticated` são
-- papéis nomeados.
revoke insert, update, delete on public.user_roles from public, anon, authenticated;

-- ── 2. O arame, no dado ──────────────────────────────────────────────────
create or replace function public.tg_user_roles_exige_um_diretor()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'diretor'::app_role) then
    raise exception
      'Isto deixaria o M4 Finance sem nenhuma pessoa na direção, e os pedidos de correção do M4 Legal ficariam sem quem os aprove. Nomeie outra pessoa antes.';
  end if;
  return null;
end $$;

drop trigger if exists user_roles_exige_um_diretor on public.user_roles;
create constraint trigger user_roles_exige_um_diretor
  after delete or update on public.user_roles
  deferrable initially deferred
  for each row
  execute function public.tg_user_roles_exige_um_diretor();

-- ── 3. A função, refeita ─────────────────────────────────────────────────
-- Some a exigência de ser admin (o Gustavo decidiu o contrário) e some a
-- contagem do último (o gatilho faz isso agora, para todos os caminhos).
-- Entram as duas guardas que os céticos acharam faltando.
create or replace function public.finance_diretor_definir(
  _target uuid,
  _ligado boolean
) returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'forbidden';
  end if;

  -- 🔴 `_ligado` NULO CAÍA NO RAMO QUE APAGA. Em plpgsql, `if <null> then A
  --    else B` executa B — e B era o delete. O zod da tela protegia a tela;
  --    a função é chamável direto por qualquer admin logado. «Idempotente nos
  --    dois sentidos» tinha um TERCEIRO valor, e ele destruía.
  if _ligado is null then
    raise exception 'ligado precisa ser sim ou não, nunca vazio';
  end if;

  if _target is null then
    raise exception 'sem pessoa não dá para decidir nada';
  end if;

  -- 🔴 NINGUÉM SE NOMEIA. A separação entre quem PEDE a correção e quem a
  --    APROVA é a razão de o cargo existir; auto-atribuível num clique, ela
  --    não existe. Tirar de si mesmo continua permitido — passar o bastão
  --    adiante não é o risco, e proibir travaria o único admin.
  if _ligado and _target = auth.uid() then
    raise exception 'Ninguém se nomeia para a direção: peça a outro administrador.';
  end if;

  if _ligado then
    insert into public.user_roles (user_id, role)
    values (_target, 'diretor'::app_role)
    on conflict do nothing;
  else
    -- Sem contagem aqui: quem garante que sobra alguém é o gatilho, e ele
    -- vale também para as cinco funções que apagam sem saber do cargo.
    delete from public.user_roles
     where user_id = _target and role = 'diretor'::app_role;
  end if;
end $$;

revoke execute on function public.finance_diretor_definir(uuid, boolean) from public, anon;
grant  execute on function public.finance_diretor_definir(uuid, boolean) to authenticated, service_role;

comment on function public.finance_diretor_definir(uuid, boolean) is
  'Acrescenta/remove o cargo de diretor SEM apagar os outros papéis — para quem '
  'é admin E direção ao mesmo tempo. Quem é só direção recebe o papel `diretor` '
  'pelo seletor comum. Ninguém se nomeia; o último diretor é protegido pelo '
  'gatilho user_roles_exige_um_diretor, não por esta função.';
