---
data: 2026-09-03 20:15 UTC
titulo: As 24 que o anon alcança — a parede está de pé, e ela é convenção
estado: AUDITORIA FEITA, nada mudado no banco
---

- Auditadas as funções `SECURITY DEFINER` que escrevem, depois de três buracos reais
  aparecerem hoje nas `legal_worker_*`. A pergunta foi a do `CLAUDE.md` §1: **«quantas
  outras têm a mesma forma?»** O documento completo está em
  `M4/Auditoria_SECURITY_DEFINER_2026-09-03.md`.

- **124** `SECURITY DEFINER` em `public`; **64 escrevem**; **24 dessas o `anon` alcança**;
  **50 o `authenticated` alcança**.

- ⭐ **Nenhuma das 24 está aberta.** 18 recusam alto com `raise exception 'forbidden'` e a
  guarda vem antes de qualquer escrita; 5 são funções de trigger; 1 filtra em silêncio.

- ⭐ **O alicerce, medido:** as 24 se defendem chamando um ajudante com `auth.uid()`, que
  para o `anon` é **NULL**. 🔴 Se qualquer ajudante devolvesse `true` — ou `null` tratado
  como verdadeiro — a parede cairia inteira de uma vez. Os **dez** devolvem **`false`**:
  `has_role` (admin e manager), `is_approved`, `can_access_unit`, `care_is_admin_or_gg`,
  `care_is_membro`, `care_is_gestao`, `legal_direcao`, `legal_pode_conferir`,
  `legal_pode_escrever`.

- 🔴 **Único achado: `care_mark_invite_sent`.** É a única das 64 que escreve **sem nenhuma
  checagem de autorização própria**, e o `authenticated` alcança. ⭐ Não é explorável na
  prática — só mexe em convite que um admin já autorizou, e exige um `uuid` que a
  `care_invites` não entrega, porque tem RLS. **Mas isso é defesa por obscuridade mais
  pré-condição de estado, não por permissão.** As outras 63 não dependem de o atacante não
  saber um número. ⏳ Merece a guarda; não consertei, é prompt para o Lovable e não é
  urgente.

- **Falso positivo do meu filtro:** `care_recompute_machine_status` aparece sem guarda, mas
  **deriva** o status de ocorrências e interdições, é idempotente, e o pior que se consegue
  chamando-a é deixar o status **correto**.

- ⚠️ **`care_cancel_invite` é a única das 24 sem `raise`** — filtra no `WHERE`. Segura
  contra `anon`, mas o efeito colateral é para gente de verdade: quem não tem permissão
  recebe **silêncio**, não erro, e a tela não distingue «não pude» de «não havia».

- ⭐ **A conclusão que interessa não é o veredito: a parede está de pé, e ela é convenção,
  não mecanismo.** Nenhuma das 24 **precisa** ser alcançável por `anon` — toda uma delas
  exige pessoa logada pela própria lógica. São seguras porque dezoito autores lembraram da
  guarda. 🔴 **E hoje se provou que a convenção falha:** três `legal_worker_*` nasceram
  abertas justamente por serem de worker — ninguém escreveu guarda porque elas nunca
  deveriam ser alcançáveis.

- ⏳ **Parei antes de propor o `revoke` em massa, de propósito.** Revogar `anon` de 24
  funções de uma vez tem risco real de quebrar fluxo que roda **antes** do login — cadastro,
  aceite de convite, confirmação de e-mail. Exige mapear quem chama cada uma no front, e
  **isso não foi feito**. Proposta medida, não prompt pronto.

- ⚠️ **Uma asserção que rotulei como asserção:** que o Postgres recusa uma função
  `returns trigger` chamada fora de contexto de trigger. **Não medi no banco dele** — medir
  exigiria chamar uma função que escreve, e se eu estivesse errado a escrita aconteceria.
  Preferi rotular a arriscar o dado.

- ⏳ **O que ficou de fora:** as demais do conjunto de 50 que o `authenticated` alcança e
  que não li uma a uma; as ~60 `SECURITY DEFINER` que **leem** com poderes do dono e
  ignoram RLS (o risco delas é vazamento, é outra pergunta); as 159 policies em si; e o
  `search_path` das 124.

## Pendências do dia que continuam abertas

- ⏳ **`fly deploy` do worker** — único passo para a corrente L69→L74 estar no ar. É dele.
- ⏳ **Publicar** o `63ff961b` (o denominador do «X de Y»), que está em preview.
- ⏳ **Fundir a branch `claude/claude-md`**, agora em `9ce4b510`.
- ⏳ **As 4 perguntas ao Lovable**, com a 1 reformulada: **«dá para apontar o build para um
  Supabase da minha conta?»**
- ⏳ **L68** — o card do IPTU ainda diz «Sem contrato no M4 Legal».
- ⏳ **Cadastrar o IPTU de Taipas**, que é o teste de ponta a ponta da corrente.
