# Depois de restaurar um backup

> Quatro arquivos, nesta ordem. Eles não constroem nada — **consertam o que o
> restore perde.** Medidos e recuperados em 09/09/2026.

## 🔴 A coisa mais importante deste arquivo

**As migrations numeradas NÃO reconstroem este banco, e nunca reconstruíram.**

Medido em 09/09/2026:

```
profiles         criada em 0 migrations
user_roles       criada em 0 migrations
units            criada em 0 migrations
extras           criada em 0 migrations
monthly_entries  criada em 0 migrations
banco_contas     criada em 0 migrations
care_machines    criada em 0 migrations
```

E `drizzle/schema.ts` tem **uma linha** — está vazio. As 41 migrations de
`drizzle/migrations/` são um **histórico incremental sobre uma base que só
existe como backup**. Quem reconstrói o banco é o backup diário do Supabase
(plano Pro, §5 do CLAUDE.md) — não este repositório.

⚠️ **Então não procure aqui um `create table`.** Se um dia alguém precisar de
verdade de um caminho de reconstrução pelo código, isso é trabalho a fazer, não
algo que exista e esteja quebrado.

## O que o restore perde, e por quê

`pg_restore --schema=public` leva o `public` e **só** o `public`. Tudo que mora
fora fica para trás, calado — nada dá erro:

| # | arquivo | o que estava fora do `public` |
|---|---|---|
| **01** | `papeis_e_extensoes` | papéis não têm schema. `worker_banco` e `sandbox_exec` |
| **02** | `fks_para_auth_users` | as 25 chaves estrangeiras que apontam para `auth.users` |
| **03** | `storage_buckets_e_policies` | os 3 baldes e as 9 políticas de `storage.objects` |
| **04** | `fecha_anon_e_authenticated` | as concessões nominais que o `REVOKE … FROM PUBLIC` do dump **não** desfaz |
| **05** | `gatilho_auth_users` | o gatilho `on_auth_user_created` — mora em `auth`, a função dele mora em `public` |

⭐ **O 04 é o que mais dói perder.** O §7 do CLAUDE.md registra: o banco
restaurado em São Paulo deu **135 funções abertas para `anon` e 135 para
`authenticated`** — todas —, e os outros oito eixos de conferência bateram.
Estrutura idêntica, porta escancarada. E `anon` é o papel de quem não fez
login, com chave que vai no pacote do front.

## A ordem, e a única que não é livre

```
01  →  antes de o restore aplicar GRANTs (28 deles citam `worker_banco`)
       restaurar o backup
02  →  precisa das tabelas de pé
03  →  precisa das funções `has_role`, `care_is_membro`, `can_access_unit`…
04  →  precisa das 135 funções existindo, uma a uma, por assinatura
05  →  precisa da `handle_new_user()`, que vem no restore do `public`
```

🔴 **O 04 nunca roda numa base vazia**: ele nomeia função por função, com
assinatura. Cada linha falharia. É o inverso do 01.

## Como conferir que deu certo

```sql
-- as concessões (§7). Depois do 04, isto cai de 135/135
select count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE')) as anon,
       count(*) filter (where has_function_privilege('authenticated', p.oid,'EXECUTE')) as auth,
       count(*) as total
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';

-- nenhuma legal_worker_* alcançável pelo navegador → tem de dar ZERO
select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%'
   and (has_function_privilege('anon', p.oid, 'EXECUTE')
     or has_function_privilege('authenticated', p.oid, 'EXECUTE'));

-- as chaves para auth.users → 25 do `public` (o total do banco dá 33; as
-- outras 8 são internas do schema `auth` e a Supabase as recria sozinha)
select count(*) from pg_constraint c
  join pg_class ct on ct.oid=c.confrelid
  join pg_namespace ns on ns.oid=ct.relnamespace
 where c.contype='f' and ns.nspname='auth' and ct.relname='users';

-- os baldes e as políticas → 3 e 9
select (select count(*) from storage.buckets) as baldes,
       (select count(*) from pg_policies where schemaname='storage' and tablename='objects') as policies;

-- 🔴 e o que NENHUM destes quatro arquivos conserta: o gatilho de auth.users.
--    `on_auth_user_created` mora em `auth`, `handle_new_user` mora em `public`
--    — o restore traz metade. Sem ele, cadastro novo não cria linha em
--    `profiles`: não quebra hoje, quebra no próximo usuário, sem erro na tela.
--    Tem de dar 1.
select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='auth' and c.relname='users' and not t.tgisinternal;
```

⭐ **Este é o `05`, e ele é diferente dos outros quatro.** Os quatro primeiros
são recuperação do que foi feito em 05/09; o `05` é o buraco que ninguém tinha
tapado. Ele foi previsto por escrito em 05/09, confirmado em 06/09, virou eixo
de conferência no §7 («tem de dar 1») — e nunca virou arquivo até 09/09/2026.

⚠️ **Não foi aplicado no banco**, de propósito: medido, o gatilho está lá e a
conferência devolve 1. Recriar sem motivo é mexer no que está de pé.

## De onde saiu isto

Os quatro foram aplicados direto no banco em 05/09/2026 e existiam **só** como
linha em `supabase_migrations.schema_migrations`. Recuperados em 09/09/2026 do
texto que foi de fato executado — versões `20260905012002`, `20260905014724`,
`20260905014748` e `20260905015006`.

⚠️ **Eles não entram no `_journal.json`.** O livro-caixa do drizzle registra o
que o drizzle aplicou, e isto não foi. Uma linha lá diria algo falso sobre quem
fez o quê.

⭐ E é por isso que o livro do drizzle parou em **04/09/2026, 14h41**, com 31
linhas: no dia seguinte a aplicação passou a ser pelo MCP do Supabase, que
escreve noutro lugar. **Não há migration perdida — há dois livros, e só um sendo
escrito.** Quem ler «31 contra 41» e sair caçando dez migrations não vai achar.
