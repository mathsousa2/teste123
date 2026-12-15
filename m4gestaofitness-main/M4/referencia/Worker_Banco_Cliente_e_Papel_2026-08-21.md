---
tipo: referencia
area: banco
---

# Worker do banco — cliente escrito e papel `worker_banco` fechado (21/08/2026)

> Item 3 da ordem que o Gustavo deu ("2 depois 3"). O item 2 (tabelas `banco_*`)
> ficou pronto antes. Aqui está o cliente, e a redução de raio que veio antes dele.

---

## 1. Por que a redução de raio veio primeiro

O Gustavo recusou o Mac como casa do worker: *"não gosto de ideia do meu mac,
isso reduz o funcionamento para quando meu mac estiver ligado."* Está certo — uma
integração bancária que só existe com o notebook aberto não é integração.

Mas alugar máquina significa **colocar o certificado do banco e uma credencial do
Supabase numa máquina que não é sua**. Então a ordem virou: primeiro medir e
encolher o que essa máquina consegue fazer, depois alugá-la.

---

## 2. O papel `worker_banco`

Papel Postgres com LOGIN, **sem acesso a tabela nenhuma**. As políticas de RLS de
todas as tabelas `banco_*` apontam só para `authenticated`; `worker_banco` não é
`authenticated`, então nem grant de coluna resolveria — e os grants de coluna que
existiam foram revogados. Ele conhece quatro funções:

| função | para quê |
|---|---|
| `banco_worker_contas()` | quais contas sincronizar |
| `banco_worker_execucao_abrir(conta, de, ate)` | abre o registro da execução |
| `banco_ingerir(conta, origem, linhas)` | grava os lançamentos |
| `banco_worker_execucao_fechar(...)` | fecha, e só então carimba `ultima_sync_em` |

Mais uma, de diagnóstico: `banco_worker_diagnostico()`, que devolve
`session_user` / `current_user` / se a guarda passa. Não devolve dado de negócio.

**Medido por catálogo, não suposto:**

```
le_extrato        false     pode_ingerir        true
le_contas         false     pode_listar_contas  true
le_conexoes       false     pode_abrir          true
le_financiamentos false     pode_fechar         true
le_dre            false
le_credencial_evo false
le_chave_evo      false
```

Ele não lê nem o extrato que ele mesmo grava.

### A guarda, e o defeito que ela tinha

`banco_ingerir` exigia `has_role(auth.uid(),'admin')` **ou** `auth.role() =
'service_role'`. Numa conexão Postgres direta não existe JWT: `auth.uid()` e
`auth.role()` voltam nulos. **O worker teria levado `forbidden` na primeira
execução** — projetado no dia 20 para um cliente que ainda não existia, e errado
para o cliente que nasceu hoje.

Agora a guarda está numa função só, `banco_worker_autorizado()`, que aceita três
caminhos: `session_user = 'worker_banco'` (o worker), `auth.role() =
'service_role'` (a aplicação) ou admin pela tela.

### A senha

Gerada **dentro do banco** (`extensions.gen_random_bytes(24)`, 48 caracteres
hexadecimais) e guardada no cofre com o nome `worker_banco_senha`. Hex de
propósito: entra em connection string sem escape. **Nunca passou pelo contexto do
modelo.** Para ler, uma vez:

```sql
SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'worker_banco_senha';
```

Revogar: `ALTER ROLE worker_banco PASSWORD NULL;`

---

## 3. O cliente

`worker-banco.js` — Node puro, uma dependência (`pg`). Roda, grava e morre;
não fica de pé, não abre porta. Portátil de propósito: **não depende de onde vai
rodar**, então a decisão de hospedagem não travou o código.

Fluxo: mTLS → token → `banco_worker_contas()` → `/transactions` paginado →
`banco_ingerir` → `banco_worker_execucao_fechar`.

**Modo `--seco`**: lê o Santander e imprime. Não abre conexão com o Postgres —
não existe caminho de código que grave. Serve para validar na máquina do Gustavo
sem que o worker more lá.

### Decisões que valem registro

**Uma chamada de `banco_ingerir` por janela — nunca por página.** O `ocorrencia`
que separa duas linhas legitimamente idênticas no mesmo dia (duas tarifas de PIX
de R$ 1,70) é um `row_number()` calculado **dentro do lote**. Se o mesmo dia
chegar em dois lotes, as duas viram ocorrência 1, geram o mesmo hash, e a segunda
é descartada como repetida — **sumiria um lançamento, em silêncio**. Por isso
página não é ingerida uma a uma, e carga histórica se faz mês a mês, nunca
cortando um dia ao meio.

**Segredo por variável de ambiente, nunca por argumento** — argumento aparece em
`ps`. E, quando há terminal, o worker **pergunta** em vez de exigir `export`:
`export SENHA=...` grava no `~/.zsh_history`, que foi exatamente como a senha do
certificado vazou em 21/08. Sem terminal (cron), falha dizendo qual variável
faltou.

**`SANTANDER_CERT_B64`** — o certificado entra como texto num segredo da
hospedagem e vira Buffer em memória. O `.pfx` **nunca é escrito no disco do
servidor alugado**.

**Certificado aberto na largada.** O `https.Agent` é preguiçoso: com senha errada
ele só reclama no handshake, com `mac verify failure`. O worker chama
`tls.createSecureContext` de propósito para a conta fechar na hora, em português.

**Janela de 7 dias, sobreposta de propósito.** Rodar de novo a mesma janela é
inofensivo — é para isso que existe o `hash_dedupe`.

**Só `/transactions`, nunca `/statements` junto.** As duas fontes descrevem o
mesmo lançamento, mas `statements` não traz `documentNumber` — o hash sai
diferente e o mesmo lançamento entraria duas vezes. Conciliar as duas fontes
exigiria outra chave; fica como questão aberta, não como código.

---

## 4. O que foi provado e o que não foi

**Provado, contra o `banco_ingerir` de produção (em transação revertida, zero
linhas deixadas):** data `dd/MM/yyyy` grava no mês certo; `DEBITO` vira negativo e
`CREDITO` positivo a partir do `creditDebitType`, não do `amount`;
`historicComplement` vazio vira NULL; duas tarifas de PIX idênticas sobrevivem
com ocorrência 1 e 2; janela sobreposta devolveu **1 nova, 4 repetidas**.

**Provado, contra um Santander de mentira (`teste-worker.js`):** paginação de
1.540 lançamentos em 3 páginas pelos **dois** mecanismos possíveis (`_offset`
começando em 1, e cursor `_nextPage`); repetição com recuo em 429; trava de 40
páginas dispara e **não grava nada**; conexão recusada falha limpo.

**NÃO provado — os dois buracos, ditos na cara:**

1. **Paginação real com mais de uma página.** Produção devolveu 269 lançamentos e
   cabem 750 numa página. Simulação é simulação. A primeira carga histórica de um
   mês cheio é o teste de verdade — o worker imprime o `_pageable` da primeira
   página exatamente para isso.
2. **Conexão pelo pooler do Supabase com o papel `worker_banco`.** A guarda confere
   `session_user`; se o Supavisor não preservar isso, a guarda recusa. Por isso a
   primeira coisa que o worker faz é chamar `banco_worker_diagnostico()` e
   imprimir o que o banco vê. Se recusar, a mensagem diz o que veio e o que era
   esperado — não vira mistério.

---

## 5. Hospedagem — recomendação, ainda não decidida

| | custo/mês | quem guarda o certificado |
|---|---|---|
| **Fly.io**, máquina agendada | ~US$ 2 | cofre da Fly, só a máquina lê |
| Hetzner CX22 | ~€ 4 | disco do servidor, administrado pelo Gustavo |
| GitHub Actions | grátis | segredos do repositório |

**Recomendação: Fly.** O GitHub Actions é grátis e mesmo assim é a pior opção:
quem tiver escrita no repositório sobe um workflow que imprime o certificado do
banco. Segredo de banco não mora junto com código.

---

## 6. Próximo passo concreto

Rodar `node worker-banco.js --seco --de 2026-08-01 --ate 2026-08-21` no Mac —
medição única, não moradia — e **procurar o débito de R$ 4.393,18 em 09/08** (CDC
Life Fitness). É a validação cruzada que ficou aberta ontem: se o extrato
confirma essa parcela, a baixa por vencimento construída em 20/08 está falando a
verdade.

---

## 7. Continua em aberto

- Verificar a segunda rodada do Lovable (referências a `secret_key` e o veredicto
  do "Testar conexão") e **publicar** — F7 está só no preview.
- Fechar julho no DRE nas três unidades.
- Confirmar se a rodada de produção que funcionou usou credencial de produção ou
  de sandbox (perguntado, nunca respondido — importa para segurança).
- Suporte do Santander: `/accounts` dá 422 com `_field: "Conta Corrente"`; tarifa
  desconhecida; o que a V2 acrescenta.
- **DDL não versionado no repositório do Lovable** — dívida declarada, e este
  documento acrescenta cinco funções a ela.
- Aricanduva e Taipas sem `evo_branch_id`; Panificação Rosa (53,7% da dívida) sem
  CNPJ, sem entidade e sem conexão.

