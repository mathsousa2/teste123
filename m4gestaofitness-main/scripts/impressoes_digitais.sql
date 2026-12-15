-- Impressões digitais do banco (o §7 do CLAUDE.md até 14/09/2026) — arame de tropeço contra mudança NÃO intencional.
-- Rode cada bloco no MCP do Supabase (execute_sql) contra São Paulo, mfksixaunpfmzbhfwqqq, e compare com o
-- número anotado no comentário de cada consulta. Última remedição completa: 10/09/2026, 18h UTC.
-- Remedição parcial em 08/10/2026, 16h26 UTC, depois da 0071 (aplicada depois do merge do #65, com a produção
-- servindo o código novo): constraints 372 (−1: saiu `assessor_externos_telefone_key`), livro do Supabase 45. Sem
-- `assessor_*`: 317 · 5830b8d1… — idêntico.
-- Remedição parcial em 08/10/2026, 16h15 UTC, depois da 0069 (contatos de fora por pessoa) e da 0070 (o CHECK das
-- propostas): constraints 373 (+3), livro do Supabase 44. Sem `assessor_*`: 317 · 5830b8d1… — idêntico. Tabelas
-- (102 · 123724 · 54a9bcd0…), concessões (65 · 121 · 147), Vault (4 · b1afad51…), policies legal_* e drizzle (31):
-- iguais às de 15h40. ⚠️ A 0071 (sai a unicidade antiga de `assessor_externos`) só depois do merge: −1 constraint.
-- Remedição parcial em 08/10/2026, 15h40 UTC, depois da 0067 e da 0068 (reuniões do Théo com quem é de fora do M4):
-- constraints 370 (+10), tabelas 102, livro do Supabase 42. Sem `assessor_*`: constraints 317 · 5830b8d1… — idêntico.
-- Concessões (65 · 121 · 147), portas do Vault (4 · b1afad51…), policies legal_* (26 · 4bf5a953…) e livro do drizzle
-- (31): iguais — a 0067 não cria função. As duas tabelas novas: RLS ligado, nada para `anon`, só SELECT de admin.
-- Remedição parcial em 08/10/2026, 04h15 UTC, depois da 0066 (agenda própria de cada pessoa): concessões +2 (as duas
-- funções do Vault por pessoa, só `service_role`), portas do Vault 4, constraints 360 (+2), tabelas 100, livro 40. Sem
-- `assessor_*`: constraints 317 · 5830b8d1… e Vault 2 · 62607baa… — idênticos. Policies legal_* iguais.
-- Remedição parcial em 08/10/2026, 03h50 UTC, depois da 0065 (tipo de aviso 'notas', das anotações do Gemini): o CHECK
-- `assessor_avisos_tipo_check` foi trocado — constraints seguem 358, com md5 novo (1fc62001…); sem `assessor_*`,
-- 317 · 5830b8d1…, idêntico; livro do Supabase 39.
-- Remedição parcial em 08/10/2026, 03h35 UTC, depois da 0064 (cobrança do Théo: duas colunas e um índice em
-- assessor_tarefas): só o livro do Supabase mudou (38); constraints seguem 358 · 9fe16e58… (coluna nula não cria
-- constraint), tabelas 99, concessões e policies iguais.
-- Remedição parcial em 08/10/2026, 02h40 UTC, depois da 0063 (pendências e recados do Théo): constraints, livro
-- do Supabase e tabelas mudaram; concessões (65 · 121 · 145), policies legal_*, gatilhos e livro do drizzle ficaram
-- iguais (a 0063 não cria função nem gatilho). Sem `assessor_*`, constraints seguem 317 · 5830b8d1….
-- Remedição parcial em 07/10/2026, 21h UTC, depois da 0062 (preferências do assessor): constraints, livro do
-- Supabase e linhas mudaram; concessões, Vault, policies legal_* ficaram iguais (a 0062 não cria função nem
-- toca legal_*). Sem `assessor_*`, constraints seguem 317 · 5830b8d1….
-- Remedição parcial em 07/10/2026, 20h UTC, depois da 0061 (assessor do WhatsApp): concessões, constraints,
-- portas do Vault, livro do Supabase e linhas — cada um medido COM e SEM `assessor_*`; o «sem» bateu com o
-- número anterior em constraints e Vault (a prova de que só o assessor mexeu). Policies legal_* e gatilhos: idênticos.
-- 🔴 Quando uma policy, função ou o gabarito mudar DE PROPÓSITO, remeça no mesmo dia e troque o número aqui —
--    impressão digital velha no aceite de um prompt é armadilha, não arame (03/09/2026).
-- ⭐ Compare consulta a consulta, nunca md5 do arquivo inteiro. A história de cada eixo está em M4/log/ (§7 antigo em
--    M4/referencia/CLAUDE_2026-09-14_antes_do_emagrecimento.md).

-- policies das tabelas legal_* → 26 · 4bf5a953ee27c643c69d9f1fd5f9ac70  (em 10/09: 26 · 6730f63e…; era 23 · c3cfb442…)
--    ⚠️ remedido em 15/09/2026: a contagem não mudou, o md5 sim — entre 10/09 e 15/09 a 0054
--    («correção do IPTU e quem vê o Finance», outra sessão) tocou policy; a 0058 (evo_dump_runs)
--    não toca tabela legal_*. Conferir com o registro daquela migration se o md5 novo é o esperado.
select count(*), md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||
       coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))
  from pg_policies where schemaname='public' and tablename like 'legal%';

-- funções legal_worker_* → 15 · 75aeec1318acd98ceb997be9f4a19ead  ⭐ IDÊNTICO ao Lovable
select count(*), md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%';

-- ⭐ as MESMAS funções, tirando a gabarito → 14 · facf5817dc1525f5109df7f1db9dae9d  ⭐ IDÊNTICO
-- Vale mais que o md5 dos 15 quando se está mexendo NA gabarito: ele responde
-- «o que eu não ia tocar continua intacto?», que é a pergunta que interessa.
-- ⭐ A ideia generaliza: antes de mexer numa função, meça o md5 de TODAS MENOS
-- ELA e leve esse número para o aceite. Foi assim que o L79 provou que só a
-- `legal_worker_concluir` tinha mudado.
select count(*), md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%'
   and p.proname <> 'legal_worker_gabarito';

-- 🔴 este tem de dar SEMPRE ZERO: nenhuma legal_worker_* alcançável pelo navegador
-- ⚠️ 05/09: passou a cobrir TAMBÉM `authenticated`. Media só `anon` — e `anon` é o
-- papel de quem não fez login. Quem entra no M4 é `authenticated`. Uma função aberta
-- só a `authenticated` dava ZERO aqui e era alcançável por qualquer um dos 16.
select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%'
   and (has_function_privilege('anon', p.oid, 'EXECUTE')
     or has_function_privilege('authenticated', p.oid, 'EXECUTE'));

-- tabelas legal_* → 14, e as 14 com RLS ligado  (eram 12/12; as duas novas nasceram com RLS)
select count(*), count(*) filter (where c.relrowsecurity)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' and c.relname like 'legal%';

-- o gabarito, em três eixos independentes → 52 linhas em 4 perfis (eram 19)
--   texto  · ddfac6b66deefc7477e69414273e0988   (era a16087b5…)
--   faixa  · c9414f3e4bce9a802a1139143af95371   (era f9296bf4…)
--   tipos  · 4fdb974646d181919f7edbfbeb64399f   (era 7c84a4e7…)
-- ⭐ 19 + 33 = 52, e 33 é exatamente o que CLT (18) e estágio (15) gravaram em 09/09.
--    A aritmética fecha contra o registro — é assim que se sabe que o salto foi intencional.
-- ⭐ Separados de propósito: o worker lê os três, e uma migration que mexe num
-- costuma NÃO dever mexer nos outros. Junto num md5 só, não se sabe qual moveu.
-- ⭐ A separação se provou em 04/09: a `0029` mexeu no TEXTO de dois campos, e
-- `faixa` e `tipos` não se moveram — foi assim que o aceite provou o escopo.
select count(*),
       md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,
       md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||
                      coalesce(max_num::text,'~'), E'\n' order by perfil, campo)) as faixa,
       md5(string_agg(perfil||'|'||campo||'|'||tipo, E'\n' order by perfil, campo)) as tipos
  from public.legal_gabaritos;

-- ⭐⭐ AS CONCESSÕES: de 147 funções em public, 65 alcançáveis por `anon`
--    e 121 por `authenticated`. (Em 10/09: 142 · 65 · 120; eram 135 · 64 · 114 em 05/09.) O único eixo que pegou o defeito.
--    Remedido em 08/10/2026 (0066): +2 no total = `assessor_google_guardar_pessoa` e `assessor_google_token_pessoa`,
--    só `service_role` — zero a mais para `anon` e `authenticated`.
--    Remedido em 07/10/2026: +2 no total = `assessor_google_guardar` e `assessor_google_token` (0061), as
--    duas só de `service_role` — zero a mais para `anon` e `authenticated`. ⚠️ Sem o assessor dá 143 · 65 · 121:
--    UMA função nova alcançável por `authenticated` entrou entre 10/09 e 15/09 sem este eixo ser remedido — as
--    candidatas são da 0054 (`legal_correcao_devolver`, `_marcar_aplicada`, `_pedir`, `legal_ve_finance`).
-- 🔴 Na madrugada de 05/09, o banco restaurado no Supabase de São Paulo deu 135 e 135:
--    TODAS abertas, inclusive as 15 `legal_worker_*`. Os outros oito eixos deram certo —
--    contagem de tabelas, de policies, de funções, os md5 todos: a estrutura estava
--    idêntica, e a porta estava escancarada. Causa: o Supabase tem um
--    `ALTER DEFAULT PRIVILEGES ... GRANT EXECUTE ... TO anon, authenticated` no schema
--    `public`, e o `REVOKE ... FROM PUBLIC` que o `pg_dump` escreve NÃO desfaz concessão
--    nominal. É a mesma armadilha que a migration `0020` já documentava — e mesmo assim
--    passou, porque nenhuma impressão digital media privilégio. Agora mede.
-- ⚠️ E o ensaio anterior tinha dado 0 por acidente: eu havia rodado
--    `drop schema public cascade` nele, o que apaga o `pg_default_acl` junto. Ensaio que
--    limpa o schema NÃO reproduz o defeito. Restaure em projeto virgem para medir isto.
select count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE')) as anon,
       count(*) filter (where has_function_privilege('authenticated', p.oid,'EXECUTE')) as auth,
       count(*) as total
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';

-- constraints de public → 372 · a2621673cf02a71f2eaf1c2e4840aeda  (0071, 08/10 16h26 UTC: −1 = a unicidade antiga de
--    `assessor_externos`, só telefone; fica a (criado_por, telefone). Antes, 0069 + 0070: 373 · 128edd73…)
--    0069 + 0070, 08/10 16h15 UTC: +3 = o CHECK do e-mail e o de
--    `vinculado_a` em `assessor_externos` e a unicidade (criado_por, telefone); trocados, só no md5, o CHECK de
--    `assessor_avisos.tipo` (+ 'conciliacao') e o de `assessor_pendencias.acao` (+ 'recados', 'reuniao_externa',
--    'conciliar'). Depois da 0071 (pós-merge): 372. Antes, 0067: 370 · cd5853c2…)
--    0067, 08/10 15h40 UTC: +10 = 4 de `assessor_externos`
--    (pkey, telefone único, CHECK do telefone, CHECK do nome) + 6 de `assessor_convites` (pkey, código único, CHECK do
--    código, as duas FK, CHECK do estado); o `assessor_avisos_tipo_check` trocado (aceita 'convite' e 'externo') só muda
--    o md5. A 0068 não mexe aqui. Antes, 0066: 360 · 17ed2716…)
--    0066, 08/10 04h15 UTC: +2 = pkey de `assessor_google_contas`
--    e o CHECK `assessor_oauth_estados_de_quem_check` (user_id ou telefone). Antes, 0065: 358 · 1fc62001…)
--    0065, 08/10 03h50 UTC: mesma contagem, md5 novo — o CHECK
--    `assessor_avisos_tipo_check` passou a aceitar 'notas'. A 0064 não mexeu aqui: 358 · 9fe16e58… ficou de 02h40 a 03h50.)
--    0063, 08/10 02h40 UTC: 358 · 9fe16e58… = +11 = 6 de `assessor_tarefas`
--    (pkey, texto, recorrencia, estado, hora-exige-data, recorrência-exige-data) + 5 de `assessor_recados` (pkey, para,
--    texto, recorrencia, estado); os dois CHECK trocados — `assessor_pendencias_acao_check` e `assessor_avisos_tipo_check`
--    — não mudam a contagem, só o md5. Antes, 0062: 347 · 1da4434a…)
--    0062, 07/10 21h: +9 = −2 do lembrete único de
--    `assessor_compromissos` +1 da lista, +4 de `assessor_preferencias`, +2 de `assessor_lembretes_google`, +4 de
--    `assessor_avisos`; antes, 0061: 338 · 56254bf2…; em 15/09: 317 · 5830b8d1…; em 10/09: 314 · ec9986ea…; eram 294 · a09a619b…)
--    remedido em 07/10/2026: +21 = as seis tabelas `assessor_*` da 0061 (5 numeros · 4 mensagens · 3 pendencias ·
--    5 compromissos · 3 config · 1 oauth_estados). SEM `assessor%` dá 317 · 5830b8d1… — idêntico a 15/09.
--    remedido em 15/09/2026: +3 = pkey, unique (unit_id, year, month, campo) e check (month) de `evo_dump_runs`
--    (0058); e o CHECK `monthly_entries_origem_valida` — que NÃO estava em migration nenhuma — foi
--    recriado pela 0059 aceitando 'nao_tem' (mesma contagem, md5 novo: 82d56224… → 5830b8d1…).
-- ⭐ EIXO NOVO em 05/09. Pega o que os outros não pegam: FK, check, unique e not-null
--    são o que uma restauração perde calada — o dado entra, a regra não vem junto.
--    Este md5 bateu igual entre o Lovable Cloud e São Paulo em 05/09, 02h01 UTC.
select count(*), md5(string_agg(c.conrelid::regclass::text||'|'||c.conname||'|'||
       pg_get_constraintdef(c.oid), E'\n' order by c.conrelid::regclass::text, c.conname))
  from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public';

-- ⭐⭐ AS PORTAS DO VAULT → 4 funções · b1afad517e584133c6743a90ce3fe91e  (08/10/2026, 0066: a quarta é
--    `assessor_google_token_pessoa` — ACL só `service_role`, sem guarda no corpo, como a da 0061; antes, 3 · e26e5d27…)
--    1 com guarda no corpo · 0 alcançáveis por anon. ⭐ IDÊNTICO em 10/09 — a guarda
--    do corpo continua lá, e é o único eixo capaz de perceber se alguém a tirar.
--    Remedido em 07/10/2026: a terceira é `assessor_google_token` (0061) — ACL apertada, só `service_role`,
--    sem corpo de guarda (é o webhook que a chama, sem usuário). SEM `assessor%` dá 2 · 62607baa… — idêntico.
-- 🔴 Ninguém — nem `anon`, nem `authenticated`, nem `worker_banco` — alcança o
--    schema `vault` ou a view `decrypted_secrets`. A ÚNICA porta são funções
--    SECURITY DEFINER, e elas se defendem de DUAS maneiras opostas, ambas certas:
--      · `evo_secret_key`          ACL larga (`authenticated`) + `has_role` NO CORPO
--      · `banco_worker_credenciais` ACL apertada (worker/service_role) + sem corpo
--    ⚠️ Não «uniformize» as duas. A primeira é chamada por PESSOA logada (dez
--    pontos de `evo.functions.ts`, todos com `context.supabase`); revogar de
--    `authenticated` derruba a integração. E trocar para o cliente admin também
--    derruba: com `service_role` não há usuário, `auth.uid()` vira NULL e a
--    própria guarda recusa todo mundo. A segunda é chamada pelo WORKER, um papel
--    de banco — ali a porta apertada é que é a defesa.
--    ⭐ Este md5 existe porque a guarda de uma delas mora no CORPO: se alguém
--    tirar o `IF NOT has_role`, nenhum outro eixo percebe.
select count(*),
       md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname)),
       count(*) filter (where pg_get_functiondef(p.oid) ilike '%has_role%')       as com_guarda,
       count(*) filter (where has_function_privilege('anon', p.oid,'EXECUTE'))    as expostas
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prokind='f'
   and pg_get_functiondef(p.oid) ilike '%decrypted_secrets%'
   and p.proname <> 'tg_care_machine_notify_stopped';

-- migrations aplicadas, drizzle → 31 (arquivo 0030). Inalterado em 10/09.
select max(id) from drizzle.__drizzle_migrations;

-- 🔴 EIXO NOVO em 10/09: O TERCEIRO LIVRO, que o §4.3 não nomeia → 45 linhas ·
--    versão máxima 20261008162639 (0071_theo_contatos_por_dono; antes, 0070: 44 · 20261008160401; 0069: 43 · 20261008155335; 0068: 42 · 20261008151623; 0067: 41 · 20261008151500; 0066: 40 · 20261008041044; 0065: 39 · 20261008034949; 0064: 38 · 20261008033039; 0063: 37 · 20261008023703; 0062: 36 · 20261007211634; 0061: 35 · 20261007200044;
--    remedido em 07/10 20h — em 15/09 eram
--    34 · 20260915221435; eram 29 · 20260909205305 em 10/09; a 0054 de outra sessão entrou em 14/09; 0057–0060 em 15/09).
--    É o que o MCP do Supabase realmente escreve, e ele
--    NÃO é o `drizzle.__drizzle_migrations` (31) nem o `_journal.json` do repositório.
--    ⚠️ Conferir o journal não basta quando outra conversa está rodando: ela aplica no
--    banco antes de escrever o arquivo. Em 09/09 o journal dizia `0041` livre enquanto
--    dez `0041_*` já estavam aplicadas aqui. TRÊS livros, e só este vê o que acabou de rodar.
select count(*), max(version) from supabase_migrations.schema_migrations;

-- ⭐⭐ CINCO EIXOS NOVOS em 06/09, medidos na restauração para São Paulo.
--    Os três primeiros pegam o que TODOS os outros deixavam passar.

-- linhas, TABELA A TABELA → 102 tabelas · 123724 linhas · 54a9bcd040c565fef16b3ba184f59bb8 (08/10/2026 15h40 UTC)
--    +2 tabelas = `assessor_externos`, `assessor_convites` (0067), vazias (sem as duas: 100 · 123724). As 32 linhas a
--    mais desde 04h15 estão nas tabelas de antes — não medi em quais. Antes da 0067: 100 · 123692 · 4d04a6d9… (04h15).
--    +1 tabela = `assessor_google_contas` (0066), vazia. Antes da 0066: 99 · 123692 · 7b52a541… (02h40).
--    +2 tabelas = `assessor_tarefas`, `assessor_recados` (0063), vazias; +1 linha = um estado de OAuth em
--    `assessor_oauth_estados` (alguém clicou «conectar» na tela). Antes da 0063: 97 · 123691 · a5f6012e… (07/10 21h).
--    0062: +3 tabelas = `assessor_preferencias`, `assessor_lembretes_google`, `assessor_avisos` (0062), vazias.
--    Antes da 0062: 94 · 123691 · 22613b0c… (07/10 20h).
--    +6 tabelas = as `assessor_*` da 0061, com 1 linha (a configuração). Em 15/09: 88 (+evo_dump_runs);
--    em 10/09: 113598 · e218c323…; eram 82 · 111885 · 457d3660… em 06/09. As linhas crescem com o uso — o md5 só
--    serve no mesmo dia; o que não pode acontecer é tabela SUMIR ou zerar.
-- 🔴 Total sozinho não prova nada: perder 40 numa tabela e ganhar 40 noutra dá o
--    mesmo total. O md5 de `tabela|contagem` pega. (22 tabelas vazias, em 06/09 e em 10/09.)
select count(*)::int as tabelas, sum(n)::bigint as linhas,
       md5(string_agg(t||'|'||n::text, E'\n' order by t)) as impressao
from (select c.relname::text as t,
       (xpath('/row/cnt/text()', query_to_xml(
         format('select count(*) as cnt from public.%I', c.relname), false, true, ''
       )))[1]::text::bigint as n
      from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
     where ns.nspname='public' and c.relkind='r') s;

-- sequências → 6 · 0d37f1530b7098043653d817e06af739 · nenhuma nunca-usada
--    ⚠️ O md5 mudar aqui é ESPERADO: `last_value` anda a cada insert. O que importa é
--    a contagem (6) e o `nunca_usadas` (0) — este md5 só serve dentro do mesmo dia.
-- 🔴 Restore que traz o dado e deixa a sequência em 1 passa em TODA conferência de
--    estrutura, e quebra no primeiro insert de segunda-feira, com chave duplicada.
select count(*), count(*) filter (where last_value is null) as nunca_usadas,
       md5(string_agg(schemaname||'.'||sequencename||'|'||
           coalesce(last_value::text,'~'), E'\n' order by schemaname, sequencename))
  from pg_sequences where schemaname='public';

-- gatilhos de public → 34 · 3bfc6d7655b61cfb4caeb31f7d6736c1  (eram 33 · 48b09f4e…)
select count(*), md5(string_agg(pg_get_triggerdef(t.oid), E'\n' order by c.relname, t.tgname))
  from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
 where not t.tgisinternal and n.nspname='public';

-- 🔴 o gatilho de auth.users → tem de dar 1
-- Previsto por escrito em 05/09 e confirmado em 06/09: `pg_restore --schema=public`
-- NÃO leva objeto do schema `auth`. O gatilho `on_auth_user_created` mora em `auth`,
-- a função `handle_new_user` mora em `public` — o restore traz metade. Sem ele,
-- cadastro novo não cria linha em `profiles`: não quebra hoje, quebra no 17º
-- usuário, sem erro na tela.
select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='auth' and c.relname='users' and not t.tgisinternal;

-- livro-caixa do drizzle → 31 linhas · d2513e8730d7b53ded2df590d072ce4e  ⭐ IDÊNTICO
-- ⚠️ O schema `drizzle` também mora fora do `public` e também não atravessa o
--    restore. Sem ele, um `drizzle-kit migrate` futuro tenta reaplicar as 31 num
--    banco onde tudo já existe.
select count(*), md5(string_agg(id::text||'|'||hash||'|'||created_at::text, E'\n' order by id))
  from drizzle.__drizzle_migrations;
