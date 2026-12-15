---
tipo: referencia
area: infra
---

# Auditoria das funções `SECURITY DEFINER` que escrevem

**03/09/2026, 20h15 UTC.** Feita depois de três buracos reais aparecerem no mesmo dia nas
`legal_worker_*` — um deles genuinamente explorável. A pergunta era: **quantas outras têm a
mesma forma?**

⚠️ **Este documento é medição, não alarme.** O número de entrada assusta e a conclusão é
tranquilizadora; as duas coisas são verdade ao mesmo tempo, e foi preciso ler para saber.

---

## 1. O terreno, medido

| | |
|---|---|
| funções `SECURITY DEFINER` em `public` | **124** |
| dessas, que **escrevem** (`insert`/`update`/`delete`/`truncate`/`drop`/`alter`/`grant`) | **64** |
| que escrevem **e o `anon` alcança** | **24** |
| que escrevem **e o `authenticated` alcança** | **50** |

🔴 **`anon` é a chave pública** — vai no pacote do front, qualquer pessoa lê. Uma função
`SECURITY DEFINER` roda com os poderes do dono e **ignora RLS**. Por isso «alcançável por
`anon`» é a coluna que interessa.

---

## 2. As 24 alcançáveis por `anon` — veredito

**Nenhuma está aberta.** Elas se defendem por três mecanismos diferentes, e a diferença
importa:

### 2.1 ✅ Dezoito recusam alto (`raise exception 'forbidden'`)

`banco_conciliar` · `banco_conexao_credenciais_gravar` · `banco_desfazer_lote` ·
`care_authorize_invite` · `care_authorize_invite_only` ·
`care_decide_maintenance_rule_proposal` · `care_deny_invite` ·
`care_submit_maintenance_rule_change` · `legal_conferir_campo` · `legal_conferir_faixa` ·
`legal_convite_aceitar` · `legal_convite_cancelar` · `legal_desfazer_campo` ·
`legal_desfazer_faixa` · `legal_devolucao_resolver` · `revoke_finance_access` ·
`substituir_parcelas` · (e `banco_conciliar`/`banco_desfazer_lote` aceitam também
`auth.role() = 'service_role'`, que é o worker).

**A guarda vem antes de qualquer escrita em todas as dezoito** — conferido lendo cada uma.

### 2.2 ⚠️ Uma filtra em silêncio: `care_cancel_invite`

```sql
UPDATE public.care_invites SET status='canceled'
 WHERE id=_invite_id
   AND (invited_by = auth.uid() OR public.care_is_admin_or_gg(auth.uid()))
   AND status IN ('pending_auth','sent');
```

**Segura contra `anon`** — com uid nulo o `WHERE` não casa. ⚠️ **Mas é a única das 24 sem
`raise`**, e o efeito colateral é para gente de verdade: quem não tem permissão recebe
**silêncio**, não erro. A tela não consegue distinguir «não pude» de «não havia».

### 2.3 ✅ Cinco são funções de trigger

`tg_care_finalize_invite` · `tg_care_machine_notify_stopped` ·
`tg_care_machines_assign_seq` · `tg_care_machines_bump_seq` ·
`tg_care_occ_sync_machine_status`

⚠️ **Isto eu não medi no banco dele, e digo por quê:** é garantia do Postgres — o plpgsql
recusa uma função `returns trigger` chamada fora de contexto de trigger, **antes** de rodar
o corpo. Testar exigiria chamar uma função que escreve, e se eu estivesse errado a escrita
aconteceria. **Preferi rotular como asserção a arriscar o dado dele.**

---

## 3. ⭐ A parede: dez ajudantes, e todos devolvem `false` para uid nulo

As 24 se defendem chamando um ajudante com `auth.uid()`. Para o `anon`, `auth.uid()` é
**NULL**. 🔴 **Se qualquer um devolvesse `true` — ou `null` tratado como verdadeiro — a
parede inteira cairia de uma vez.** Medido, um por um:

| ajudante | com uid nulo |
|---|---|
| `has_role(null,'admin')` · `has_role(null,'manager')` | `false` |
| `is_approved(null)` | `false` |
| `can_access_unit(null,'rdp')` | `false` |
| `care_is_admin_or_gg(null)` · `care_is_membro(null)` · `care_is_gestao(null)` | `false` |
| `legal_direcao(null)` | `false` |
| `legal_pode_conferir(null,'rdp')` · `legal_pode_escrever(null,'rdp')` | `false` |

**`false`, não `null`.** É este o alicerce de toda a autorização do sistema, e ele é sólido.

---

## 4. 🔴 O único achado: `care_mark_invite_sent`

```sql
CREATE OR REPLACE FUNCTION public.care_mark_invite_sent(_invite_id uuid)
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  UPDATE public.care_invites SET status='sent'
   WHERE id=_invite_id AND status='pending_auth' AND authorized_by IS NOT NULL;
$function$
```

- **É a única das 64 que escreve sem nenhuma checagem de autorização própria.**
- `anon` **não** alcança (✅), mas **`authenticated` alcança** — qualquer pessoa logada.
- ⭐ **Não é explorável na prática, e vale dizer por quê:** ela só mexe num convite que já
  está `pending_auth` **e já tem `authorized_by` preenchido**, ou seja, que um admin já
  autorizou; e exige o `uuid` do convite, que não se adivinha e que a `care_invites` não
  entrega (tem RLS). O papel também não sai daqui — ele entra no login real, pelo
  `tg_care_finalize_invite`.
- 🔴 **Mas isso é defesa por obscuridade mais pré-condição de estado, não por permissão.**
  As outras 63 não dependem de o atacante não saber um número. **Esta merece a guarda que
  todas as outras têm** — um `care_is_admin_or_gg(auth.uid())` com `raise`.

⏳ **Não consertei.** É mudança de banco, então é prompt para o Lovable, e não é urgente:
fica na fila, não na frente.

**`care_recompute_machine_status`** também aparece sem guarda, e aí é falso positivo: ela
**deriva** o status a partir de ocorrências e interdições, é idempotente, e o pior que se
consegue chamando-a é deixar o status **correto**.

---

## 5. ⭐ A conclusão que interessa, e ela não é o veredito

**A parede está de pé. Mas ela é convenção, não mecanismo.**

Nenhuma das 24 **precisa** ser alcançável por `anon` — toda uma delas exige pessoa logada
pela própria lógica. Elas são seguras porque **dezoito autores lembraram de escrever a
guarda** e porque **dez ajudantes devolvem `false`**. 🔴 **E hoje mesmo se provou que a
convenção falha:** três `legal_worker_*` nasceram alcançáveis por `anon` sem guarda nenhuma
— porque são funções de worker, nunca deveriam ser alcançáveis, e ninguém escreveu guarda
justamente por isso.

⭐ **O endurecimento barato é o mesmo padrão do `CLAUDE.md` §4.1:** função que só pessoa
logada deveria chamar não tem por que ser executável pelo `anon`.

```sql
revoke execute on function public.<nome>(<tipos>) from public, anon;
grant  execute on function public.<nome>(<tipos>) to authenticated;
```

⚠️ **E aqui eu paro, de propósito.** Revogar `anon` de 24 funções de uma vez é mudança com
risco real de quebrar algum fluxo que roda **antes** do login — cadastro, aceite de
convite, confirmação de e-mail. Fazer isso exige mapear quem chama cada uma no front, e
**isso não foi feito**. ⏳ Fica como proposta medida, não como prompt pronto.

---

## 6. O que esta auditoria NÃO cobriu

- ⏳ **As 14 que escrevem e o `authenticated` alcança sem eu ter lido uma a uma.** Li as 24
  do `anon` e as 6 que o filtro apontou; sobram as demais do conjunto de 50.
- ⏳ **As 60 `SECURITY DEFINER` que não escrevem.** Leem com poderes do dono e ignoram RLS —
  o risco delas é **vazamento**, não escrita, e é outra pergunta.
- ⏳ **As policies de RLS em si.** 159 no schema, 23 nas `legal%`. A auditoria olhou função,
  não policy.
- ⏳ **O `search_path`.** Todas as que li têm `SET search_path`, que é o certo; não conferi
  as 124.

