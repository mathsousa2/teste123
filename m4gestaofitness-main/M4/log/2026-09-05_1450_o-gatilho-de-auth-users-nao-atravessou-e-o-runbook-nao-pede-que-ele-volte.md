---
data: 2026-09-05T14:50:00Z
titulo: O gatilho de auth.users não atravessou — e o runbook não pede que ele volte
estado: DEFEITO MEDIDO NOS DOIS BANCOS · correção de uma linha, não aplicada
---

- 🔴 **`auth.users` em São Paulo não tem gatilho nenhum.** Medido por mim, nos dois lados, na
  mesma hora:

| medição | Lovable Cloud (origem) | São Paulo (`mfksixaunpfmzbhfwqqq`) |
|---|---|---|
| gatilho em `auth.users` | **`on_auth_user_created`** | 🔴 **(NENHUM)** |
| função `public.handle_new_user` | existe | **existe — e está órfã** |

- **A definição exata na origem:**
  `CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user()`
- 🔴 **A consequência é silenciosa, e é a pior forma de defeito:** depois do corte, **cadastro
  novo não cria a linha em `profiles`**. Ninguém vê erro. **Os 16 usuários de hoje não são
  afetados — quebra no 17º**, e derruba a cadeia do convite do Care, que é o caminho de entrada
  de gente nova.
- ⭐ **A causa raiz é conhecida e estrutural:** `pg_dump` do schema `public` **não leva objeto do
  schema `auth`**. O gatilho mora em `auth`, a função mora em `public` — o restore trouxe metade.

#### ⚠️ Erro meu registrado — o ensaio viu e leu ao contrário

- Na conferência de **05/09 00:25**, a medição do ensaio devolveu *«nenhum trigger de usuário»* e
  aquilo foi lido como **boa notícia** (nada estranho no banco novo). **Era exatamente a prova da
  ausência**, e passou como se fosse a prova da limpeza.
- ⭐ **A lição: «não encontrei nada» só é boa notícia depois de eu perguntar quanto DEVERIA ter
  encontrado.** Contagem de destino sem a contagem de origem ao lado não é conferência.

#### O runbook das 13:40 não cobre isto — e cobre todo o resto

- A tabela «o que precisa ser refeito depois de restaurar» lista quatro migrations de cola
  (`m4_papeis_e_extensoes`, `m4_fks_para_auth_users`, `m4_storage_buckets_e_policies`,
  `m4_fecha_anon_e_authenticated`). **O gatilho não está em nenhuma delas.**
- ⏳ **Entra como quinto item da Fase 4**, depois de restaurar:
  ```sql
  create trigger on_auth_user_created after insert on auth.users
    for each row execute function public.handle_new_user();
  ```
  ⚠️ **Com `public.` na frente** — a definição da origem não qualifica o schema, e depende do
  `search_path` de quem executa.
- ⏳ **E um eixo novo para o aceite da Fase 5:** `select count(*) from pg_trigger t join pg_class c
  on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='auth' and
  c.relname='users' and not t.tgisinternal` → **tem de dar 1**, nos dois bancos.

#### ⭐ O resto do aceite da Fase 5 já bate — conferido agora, eixo por eixo

| eixo | runbook espera | São Paulo hoje |
|---|---|---|
| funções em `public` | 135 | **135** ✅ |
| alcançáveis por `anon` | 64 | **64** ✅ |
| alcançáveis por `authenticated` | 114 | **114** ✅ |
| 🔴 `legal_worker_*` por `anon` **ou** `authenticated` | **0** | **0** ✅ |
| `legal_worker_*` no total | 15 | **15** ✅ |
| constraints de `public` | 294 | **294** ✅ |
| policies `legal%` | 23 | **23** ✅ |
| tabelas `legal%` | 12 | **12** ✅ |

- ⚠️ **Correção de uma leitura minha, na mesma sessão:** eu quase registrei que a migration
  `m4_fecha_anon_e_authenticated` «não mudou os advisors, `anon` ainda executa 64 funções». **Fui
  conferir e 64 é o valor da PRÓPRIA ORIGEM** — está na tabela de aceite do runbook como o número
  esperado. **São Paulo bate com a origem; não há defeito.** É a segunda vez hoje que quase
  levanto alarme por comparar um número contra a minha expectativa em vez de contra a medição do
  outro lado.

#### O estado dos segredos, medido

- **Vault de São Paulo tem 2 de 6:** `care_webhook_base_url` e `worker_banco_senha`.
- 🔴 **As 3 chaves do EVO estão lá como vínculo morto:** `evo_credentials` tem **3 linhas**, e
  **0 dos 3 `secret_id` resolvem** em `vault.secrets`. `evo_secret_key()` devolve NULL e a
  integração para **sem erro**. ✅ **O runbook já cobre** (Fase 9, resalvar pela tela de admin) —
  fica só o reforço de que **recadastrar pelo nome não resolve**: o vínculo é por UUID.
- ⏳ **`care_webhook_secret` continua ausente** — ✅ coberto na Fase 7, valor novo nos dois lados
  no mesmo minuto, e **exige `publish`**.

#### Fica aberto

- ⏳ **Acrescentar o gatilho à Fase 4 e o eixo à Fase 5 do runbook** — o runbook é documento de
  outra sessão; **não escrevi nele**, conforme a convenção. Este registro é o pedido.
- ⚠️ **Origem já tem 104 linhas a mais** que o restore de 01:13. O corte de hoje refaz o export,
  então some — **mas só se o export novo for mesmo baixado antes da limpeza.**

