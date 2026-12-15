---
data: 2026-09-09
titulo: As quatro operações da mudança de casa, e por que o Diretor não aparece no seletor
estado: commitado em `079a5f7c`, ramificação `saldo-e-contrapartes`
---

## O que se recuperou

Quatro migrations aplicadas em 05/09/2026 existiam **só no banco**, como linha em
`supabase_migrations.schema_migrations`. Agora estão em `drizzle/pos-restore/`,
recuperadas do texto que foi de fato executado — 71/21/92 revokes no arquivo,
71/21/92 na fonte; 25 FKs; 3 baldes; 9 políticas.

São as quatro coisas que `pg_restore --schema=public` perde por morarem fora do
`public`. A quarta é a que fechou as 135 funções abertas do §7.

## 🔴 Erro do assistente: eu dei uma premissa errada e trabalhei em cima dela

Eu disse ao Gustavo que, sem esses arquivos, *«uma reconstrução pelas migrations
sairia com a porta aberta»*. **Medido: não sairia reconstrução nenhuma.**

```
profiles, user_roles, units, extras, monthly_entries,
banco_contas, care_machines  →  criadas em ZERO migrations
drizzle/schema.ts            →  1 linha, vazio
```

As 41 migrations são histórico incremental sobre uma base que só existe como
backup. **Nunca houve caminho de reconstrução pelo código**, e isso não quebrou
em 05/09 — sempre foi assim.

⚠️ **E a premissa errada quase produziu um defeito de ordem.** Eu ia nomear a
pasta `alicerce`, com a instrução «rode isto ANTES das migrations numeradas». O
arquivo 04 são 92 `revoke` que nomeiam função por função, com assinatura: numa
base vazia cada linha falharia. Ele só funciona **depois** do restore.

⭐ A lição: *«a pasta é o alicerce» e «a pasta é o pós-restore» pareciam a mesma
decisão de nome, e eram duas leituras diferentes do que o repositório é.* A
medição que separou as duas custou uma consulta — `grep -l "create table …"`.

## ⚠️ Levantei alarme pela forma, e desta vez parei antes de falar

Medindo as concessões, achei dez funções alcançáveis por `authenticated` com
nomes que assustam: `wipe_finance_data`, `wipe_unit_finance`,
`banco_conexao_credenciais_gravar`, seis `banco_worker_*`, `banco_ingerir`.

**As dez se defendem no corpo** — `has_role` ou `banco_worker_autorizado`, todas
`SECURITY DEFINER`, todas levantando `forbidden`. É o mesmo padrão que o §7
descreve para a `evo_secret_key`: ACL larga + guarda no corpo, de propósito.

O §1 registra que isso já produziu recuo constrangido duas vezes em 03/09. Desta
vez a consulta veio antes da frase. O crescimento de **114 → 118** funções
alcançáveis por `authenticated` é função nova, guardada.

## Por que o «Diretor» não aparece no seletor de papéis

Pergunta do Gustavo, olhando `/finance/usuarios`. Medido:

- `ROLE_OPCOES` (`usuarios.tsx:37`) e o zod `ROLE` (`users.functions.ts:7`) têm
  **quatro** papéis; o enum `app_role` do banco tem **cinco**.
- 🔴 **E acrescentar ali seria defeito, não conserto.** O seletor chama
  `change_user_role`, cujo corpo é `DELETE FROM user_roles WHERE user_id=target`
  seguido de um `INSERT` — **troca, não acrescenta**. Escolher «Diretor»
  apagaria o `admin` da pessoa.
- E o efeito seria o oposto do pretendido: a aba «Correções» vive dentro de
  `isAdmin ? [...]` (`AppShell.tsx:182`). Sem `admin`, ela perderia a própria
  aba que o cargo dá.
- A migration `0033` já tinha decidido isso por escrito: *«`diretor` é papel
  ACRESCENTADO, não substituto»*. O banco confirma: os 2 que têm aparecem como
  `admin + diretor`, duas linhas cada.

⭐ **O que falta de verdade:** as três funções que a tela usa —
`approve_user`, `approve_user_with_units`, `change_user_role` — **apagam os
outros papéis antes de inserir**. Não existe função que ACRESCENTE. Então não há
caminho de tela para dar nem tirar `diretor`: os dois que têm foram por `insert`
direto no banco.

**Pendência desenhada, não construída:** um interruptor separado na linha da
pessoa («decide as correções do Legal»), com uma função que acrescenta sem
apagar e que recuse ligar em quem não é `admin` — senão liga um cargo que a
pessoa não consegue exercer.

## Ainda aberto

- 🔴 A quinta coisa que o restore perde e que **não tem arquivo**: o gatilho
  `on_auth_user_created` (mora em `auth`; `handle_new_user` mora em `public`).
  Hoje o banco tem 1, medido. Sem ele, cadastro novo não cria `profiles`.
- O motor: `ordem.ts` continua escrito, testado e **chamado por ninguém** — só
  o teste dele o importa. A segunda fonte (`contraparte`) é o que o acorda.
