---
tipo: referencia
area: finance
---

# Por que o M4 Finance é lento — investigação completa

**25/08/2026.** Substitui e amplia `Lentidao_Troca_de_Aba_Medida_2026-08-24`.
Tudo aqui é medido em produção: `EXPLAIN ANALYZE` no banco, Performance API no
navegador, e leitura do código. Onde há inferência, está escrito que é inferência.

> **Correção de 25/08, madrugada.** A tabela "o que parecia culpado" dizia que
> `banco_transacoes` tinha **3.324 linhas**. Esse número era a **estimativa** do
> `pg_stat_user_tables`, não a contagem. Além disso, a carga histórica avançou no
> mesmo dia (dez/2025 e a janela de agosto). **A contagem real agora é 3.879.**
> O `EXPLAIN ANALYZE` foi refeito com os dados de hoje: **0,87 ms** (com cache
> quente; 16,8 ms na primeira medição, com cache frio). A conclusão não muda —
> fica mais forte.

---

## A constante que explica quase tudo

**Cada consulta ao banco feita de dentro de uma server function custa ~250 ms.
A mesma consulta executa em menos de 20 ms no Postgres.**

Medição controlada, cada função chamada 4× em produção, mediana:

| Função | Consultas em série | Mediana |
|---|---|---|
| `listCustomRows` | 1 | **284 ms** |
| `getEntries` | 1 | **326 ms** |
| `getBancoConciliadoPorLinha` | 2 | **513 ms** |
| `getMyProfile` | 3 | **773 ms** |
| `listExtras` | 4 | **949 ms** |
| `getBancoSaude` | **6 consultas, mas só 4 em série** | **933 ms** |

A última linha é a prova mais limpa da investigação: `getBancoSaude` faz **seis**
consultas e custa o mesmo que `listExtras`, que faz quatro — porque três das seis
estão dentro de um `Promise.all`. **O que custa é a profundidade da fila, não a
quantidade.**

Referências de rede, medidas do mesmo navegador:

- navegador → servidor do app: **~50 ms**
- navegador → Supabase (REST): **~65 ms**
- navegador → Supabase (auth): **~34 ms**
- Postgres executando a consulta mais pesada da conciliação: **0,87 a 16,8 ms**,
  conforme o cache (índice `ix_banco_transacoes_conta_data` em uso)

Ou seja: das ~250 ms de uma consulta, **~230 ms não são banco nem internet do
usuário**. São o caminho entre o servidor do app e o Supabase.

**Inferência, não medição:** a causa mais provável é que cada chamada abre uma
conexão nova. O middleware `requireSupabaseAuth` chama `createClient(...)` a cada
requisição, sem reaproveitar instância. DNS + TCP + TLS + requisição ≈ 4 idas e
voltas; a ~55 ms cada, dá os ~220 ms observados. A alternativa é o servidor do app
estar longe do banco. Só quem tem acesso à infraestrutura da Lovable fecha essa
questão — mas o efeito é o mesmo e o conserto no código independe da resposta.

---

## O caminho crítico de uma troca de aba

Conciliação, medido: **4,5 segundos**. Em ordem, cada passo esperando o anterior:

```
   0 →  355   auth/v1/user                    checagem de sessão
 358 → 1347   getMyProfile                    4 idas em série
1351 → 2185   getMyProfile   (2ª vez)         beforeLoad da própria rota
1671 → 2997   getMyProfile   (3ª vez)         useMyProfile no AppShell
2188 → 2495   JS da rota
3001 → 4078   getMyProfile   (4ª vez)
3475 → 4504   os dados da conciliação
```

**Os dados que a tela mostra só começam a ser buscados a 3,5 segundos do clique.**
Antes disso é só o app confirmando quem você é.

**Estado depois da rodada 1 de conserto (publicada em 25/08):** 4.504 → **1.350 ms**,
zero chamadas de perfil por navegação. Ver
`Desempenho_Rodada_1_Conferida_2026-08-25`.

---

## As causas, em ordem de segundos custados

### 1. ~250 ms por consulta, contra <20 ms de trabalho real

O multiplicador de todo o resto. ~93% de cada ida é overhead. Enquanto essa
constante existir, **toda** melhoria vira "menos idas", não "consultas melhores".
**Continua de pé** — não foi tocada na rodada 1.

### 2. A identidade é confirmada de 3 a 8 vezes por navegação — **CONSERTADO**

Numa carga de `/finance/conciliacao` como admin, o app estabelecia "esta pessoa é
admin" **oito vezes**: `auth.getUser()`, `getMyProfile` ×3 (layout, rota e menu,
sem cache comum), `getClaims` a cada RPC, RPC `has_role` ×2, e leitura direta de
`user_roles` ×3.

Depois da rodada 1: **zero** chamadas de perfil por navegação.

### 3. Idas em série que poderiam ser paralelas — **CONSERTADO**

`getMyProfile` (649 → 300 ms) e `listExtras` (921 → 513 ms) passaram a usar
`Promise.all`. `listUnits` também.

### 4. Um funil na Conciliação — **CONSERTADO**

As cinco consultas da tela esperavam o `getBancoSaude`. Agora começam junto:
medido em produção, todas a **+291 ms**.

### 5. `listExtras` devolvia 393 KB para usar um mês — **CONSERTADO na Conciliação**

Passou a aceitar um `ano` opcional; na Conciliação a resposta caiu para **116 KB**.
Dashboard, Lançamentos, Histórico e Projeção **continuam recebendo os 393 KB** —
de propósito, porque recortar o alcance dessas telas sem conferir uma a uma é
como se erra um número financeiro sem perceber.

Agrava o que sobrou: `select("*")` em `extras`, e `financiamento_parcelas` sem
`.limit()` e sem recorte de data quando o `ano` não vem.

### 6. Passar o mouse já paga a conta

`defaultPreload: "intent"` com 30 ms de espera. Depois do item 2 isso passou a
custar quase nada, então **não foi mexido** — e o preload existe justamente para
deixar a navegação mais rápida.

### 7. Só na primeira carga: `ssr: false`, 83 arquivos, e um remonte — **em aberto**

- `_authenticated` tem `ssr: false`: nada do Finance vem pronto do servidor.
  Primeira carga medida: **4,4 s**.
- **83 arquivos de JS, 987 KB descomprimidos** (gzip; brotli economizaria ~20%).
  O maior é `index` com 448 KB.
- `__root.tsx` troca o componente que embrulha a árvore depois da hidratação
  (`QueryClientProvider` → `PersistQueryClientProvider`). Como o **tipo** do
  elemento muda, o React desmonta e remonta o app inteiro uma vez — e toda
  consulta da casca dispara duas vezes.
- `WelcomeSplash` começa em `phase: "cover"`, cobertura opaca de tela cheia, e só
  sai quando o perfil responde.

---

## O que parecia culpado e não é — descartado por medição

Registrado porque cada um desses custaria dias de trabalho à toa:

| Suspeito | Veredito |
|---|---|
| Volume de dados / falta de índice | **Não.** Maior tabela: `banco_transacoes`, **3.879 linhas** (contagem real, 25/08). `monthly_entries` tem 66. `banco_conciliacoes`, zero. A consulta mais pesada roda em **0,87 ms** com índice. |
| React Query refazendo consultas | **Não.** `staleTime` de 5 min funciona: na 2ª visita ao Dashboard nenhuma consulta de dados repetiu. |
| O cache de 1,6 MB no IndexedDB | **Não.** Medido: `JSON.parse` 4 ms, `JSON.stringify` 1 ms, gravação 13 ms. |
| Travamento da thread principal | **Não.** Zero tarefas longas (>50 ms) nas janelas amostradas. |
| Baixar JS a cada aba | **Quase não.** 300–610 ms na primeira visita a cada rota, **zero** depois. |
| Internet do usuário | **Não.** 34–65 ms até o Supabase, ~50 ms até o app. |

---

## O que falta, por retorno

1. **A constante de 250 ms** — conversa com a Lovable sobre conexão reaproveitada
   e região do servidor. É a única alavanca que melhora tudo de uma vez, e a
   única que não está nas nossas mãos. Se cair, os 1.350 ms de hoje viram algo
   perto de 200.
2. **`listExtras` com recorte nas outras telas** — uma a uma, conferindo os
   números de cada uma.
3. **Primeira carga**: `ssr: false`, o remonte pós-hidratação, o tamanho do
   pacote. Nada disso afeta troca de aba.

**Decisão que é sua, não técnica:** cache de identidade é cache de permissão. O
`staleTime` ficou em **30 segundos** — no pior caso, 30 s de acesso depois de um
papel ser revogado.

---

## Duas observações fora do tema

- **1,1 MB dos 1,6 MB do cache persistido é do M4 Care** (`["care","products"]`,
  1.252 itens), carregado dentro da sessão do Finance. Não custa velocidade, mas
  significa que dados do Care e números financeiros ficam guardados sem
  criptografia no navegador da máquina. *(A identidade saiu do IndexedDB na
  rodada 1; o resto continua.)*
- **`getBancoPendentesContagem` usa `.maybeSingle()` em `user_roles` filtrando só
  por `user_id`.** Quem tiver mais de um papel recebe erro em vez da linha de
  admin. É correção, não desempenho — mas está a um passo de virar chamado.

