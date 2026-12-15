-- ════════════════════════════════════════════════════════════════════════
-- 0052 — dar e tirar o cargo de DIRETOR sem apagar os outros papéis.
--
-- 🔴 O BURACO, medido em 09/09/2026.
--
-- O cargo `diretor` existe desde a `0033` e funciona: duas pessoas o têm, a
-- aba «Correções» só aparece para elas (`AppShell.tsx:182`) e a aprovação se
-- defende com `_role: 'diretor'` no banco. Mas **não há caminho de tela para
-- concedê-lo nem para tirá-lo**: as TRÊS funções que a tela usa apagam antes
-- de inserir.
--
--     approve_user             DELETE ... WHERE user_id=target; INSERT
--     approve_user_with_units  idem
--     change_user_role         idem
--
-- Os dois que têm o cargo hoje foram por `insert` direto no banco.
--
-- ⚠️ E acrescentar «Diretor» ao seletor de papéis da tela seria DEFEITO, não
--    conserto: ele chama `change_user_role`, que troca. Escolher «Diretor»
--    apagaria o `admin` da pessoa — e a aba «Correções» vive dentro de
--    `isAdmin`, então ela perderia justamente a aba que o cargo dá.
--
-- ⭐ A `0033` já tinha decidido a forma, por escrito: «`diretor` é papel
--    ACRESCENTADO, não substituto». Esta função é a primeira que respeita isso.
--
-- ── As quatro guardas, e o porquê de cada uma ────────────────────────────
--
-- 1. Só `admin` chama. Igual a todas as funções de papel deste projeto.
--
-- 2. 🔴 SÓ QUEM JÁ É `admin` PODE VIRAR DIRETOR. Sem isto, dá para ligar um
--    cargo que a pessoa não consegue exercer: `isDiretor` fica true e a aba
--    continua invisível, porque o `AppShell` monta as abas de diretor DENTRO
--    do ramo `isAdmin`. Cargo que não se exerce é pior que cargo nenhum — ele
--    faz alguém achar que a fila de correções tem dono.
--
-- 3. 🔴 NÃO DEIXA TIRAR O ÚLTIMO. Sem diretor, nenhum pedido de correção do
--    M4 Legal pode ser aprovado, e nada na tela diz por quê. A fila fica
--    parada esperando alguém que não existe.
--
-- 4. Idempotente nos dois sentidos: ligar quem já é não duplica linha
--    (`on conflict do nothing` pela unicidade), desligar quem não é não erra.
--
-- ⚠️ O que ela NÃO faz: não mexe em nenhum outro papel. É o ponto inteiro.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.finance_diretor_definir(
  _target uuid,
  _ligado boolean
) returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_alvo_e_admin boolean;
  v_quantos      int;
begin
  -- 1. Só admin.
  if not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'forbidden';
  end if;

  if _ligado then
    -- 2. Cargo que não se exerce não se concede.
    select exists (
      select 1 from public.user_roles
       where user_id = _target and role = 'admin'::app_role
    ) into v_alvo_e_admin;
    if not v_alvo_e_admin then
      raise exception 'Só quem já é Administrador pode ser Diretor: a aba Correções vive dentro do acesso de administrador, e sem ele o cargo não se exerce.';
    end if;

    insert into public.user_roles (user_id, role)
    values (_target, 'diretor'::app_role)
    on conflict do nothing;
  else
    -- 3. O último não sai.
    select count(distinct user_id) into v_quantos
      from public.user_roles where role = 'diretor'::app_role;
    if v_quantos <= 1 and exists (
      select 1 from public.user_roles
       where user_id = _target and role = 'diretor'::app_role
    ) then
      raise exception 'Este é o único Diretor. Sem nenhum, os pedidos de correção do M4 Legal ficam sem quem os aprove — nomeie outro antes de tirar este.';
    end if;

    delete from public.user_roles
     where user_id = _target and role = 'diretor'::app_role;
  end if;
end $$;

-- ── §4.1: as DUAS metades. `public` é conceito; `anon` e `authenticated` são
--    papéis NOMEADOS, e revogar de um não revoga do outro.
-- ⚠️ Diferente das funções do worker: esta é chamada por PESSOA LOGADA, da
--    tela de usuários. Então a ACL fica larga para `authenticated` e quem
--    decide é o `has_role` NO CORPO — o mesmo desenho da `evo_secret_key`,
--    descrito no §7 do CLAUDE.md («as portas do vault»). Fechar para
--    `authenticated` aqui derrubaria a tela; trocar para `service_role`
--    também, porque aí `auth.uid()` vira NULL e a própria guarda recusa todo
--    mundo.
revoke execute on function public.finance_diretor_definir(uuid, boolean) from public, anon;
grant  execute on function public.finance_diretor_definir(uuid, boolean) to authenticated, service_role;

comment on function public.finance_diretor_definir(uuid, boolean) is
  'Liga/desliga o cargo de diretor SEM apagar os outros papéis. Só admin chama; '
  'só quem já é admin recebe; e o último diretor não pode ser removido.';
