---
tipo: referencia
area: banco
---

# Girar a senha do `worker_banco` — passo a passo

**Por que.** A senha apareceu em texto claro num transcript de conversa em 25/08 e
continua valendo. Enquanto não girar, ela vale para qualquer um que leia aquele
transcript.

**Quem faz o quê.** Você digita tudo. Eu não toco em credencial: não gero, não
leio, não colo senha. Confiro do meu lado por impressão digital — nome do
segredo, comprimento, digest — nunca pelo valor.

**Quando.** Logo depois de uma rodada bem-sucedida das **06:10**. Entre o passo 2
e o passo 3 os dois workers ficam quebrados; começando depois das 06:10 você tem
o dia inteiro de folga antes da próxima rodada obrigatória.

---

## ⚠️ Correção de 31/08 — são SETE lugares, não três, e um deles manda nos outros

O `fly secrets list` de 31/08 mostrou que o `m4-worker-leitor` guarda a conexão
**duas vezes**: como `DATABASE_URL` **e** como variáveis separadas.

| app | segredo | é lido hoje? |
|---|---|---|
| `m4-worker-banco` | `DATABASE_URL` | **sim** — é o único caminho |
| `m4-worker-leitor` | `DATABASE_URL` | **sim** — e ele vence |
| `m4-worker-leitor` | `PGPASSWORD` | **não** (hoje) |
| `m4-worker-leitor` | `PGHOST` · `PGPORT` · `PGUSER` · `PGDATABASE` | **não** (hoje) |

A razão está numa linha, repetida igual em `agenda-leitor.js`, `leitor-ocr.js` e
`leitor-extrai.js`:

```js
const porPartes = !process.env.DATABASE_URL && !!process.env.PGHOST;
```

> **O caminho por partes só liga quando `DATABASE_URL` está AUSENTE.** Como ela
> está definida no leitor, as cinco variáveis `PG*` são código morto hoje.

O caminho por partes existe por um motivo real, registrado no comentário do
`agenda-leitor.js`: senha com caractere que quebra a URL faz o parser cortar no
lugar errado e inventar um host. Por isso a senha nova é **hex** (passo 1) — hex
nunca precisa de escape, e a URL fica segura.

### O que isso muda na execução

**Atualizar `PGPASSWORD` sozinho não faz nada.** E — o que importa mais — **deixar
`PGPASSWORD` com a senha velha planta uma bomba-relógio**: no dia em que alguém
remover `DATABASE_URL`, ou o problema de parser voltar, o worker cai
silenciosamente no caminho por partes com a senha **antiga** e falha com
`password authentication failed`. Ninguém vai ligar isso a uma rotação feita
meses antes.

**Então: atualize os dois caminhos, mesmo o que não é lido.** Um `fly secrets set`
por app, com tudo junto — um restart, não vários.

### Uma limpeza que fica para depois, como decisão separada

Ter a conexão em dois lugares é uma fonte de verdade a mais do que se precisa. O
fim natural é **um só**. Mas apagar as `PG*` é decisão consciente (elas são a
rede de segurança do problema de parser), não efeito colateral de uma rotação.
Fica anotado, não feito aqui.

---

## Passo 0 — ver o que existe

```
fly secrets list -a m4-worker-banco
fly secrets list -a m4-worker-leitor
```

Pode colar a saída na conversa sem medo: `fly secrets list` mostra **nome e
digest**, nunca o valor. Serve para confirmar os nomes e para comparar o digest
depois.

**Digests de antes, medidos em 31/08 — os três que TÊM de mudar:**

| app | segredo | digest antes |
|---|---|---|
| `m4-worker-banco` | `DATABASE_URL` | `227152c1d5328b48` |
| `m4-worker-leitor` | `DATABASE_URL` | `639b67ed949a38c6` |
| `m4-worker-leitor` | `PGPASSWORD` | `c65792fa12e7262f` |

`PGHOST`, `PGPORT`, `PGUSER` e `PGDATABASE` **não mudam** — o host é o mesmo.

## Passo 1 — gerar a senha nova

```
openssl rand -hex 32
```

**Hex de propósito.** A senha vai dentro de uma URL (`postgres://usuario:senha@host`),
e caracteres como `/ + @ : ? #` quebram a URL ou mudam o sentido dela. Hex só tem
`0-9a-f`, então nunca precisa de escape.

Guarde no gerenciador de senhas **antes** de seguir. Se você perder a senha entre
o passo 2 e o passo 3, os workers ficam fora até você gerar outra e repetir.

## Passo 1.5 — pegar host, porta, usuário e base, sem expor a senha

O `fly secrets list` não mostra valores, e você precisa deles para remontar a URL
do leitor. Peça só os quatro que **não** são segredo:

```
fly ssh console -a m4-worker-leitor -C "printenv PGHOST PGPORT PGUSER PGDATABASE"
```

**Não inclua `PGPASSWORD` nesse comando.** Para o `m4-worker-banco`, a URL usa o
*pooler* (porta `6543`) — confira no painel do Supabase; o leitor pode usar a
conexão direta (`5432`). **Não invente, não troque uma pela outra.**

## Passo 2 — trocar no Postgres

No SQL editor do Supabase:

```sql
alter role worker_banco with password 'A_SENHA_NOVA';
```

A partir daqui os dois workers falham a conexão. É esperado. Siga direto para o 3.

## Passo 3 — atualizar os segredos

`fly secrets set` reinicia a máquina. **Um comando por app**, com todas as
variáveis daquele app juntas — assim é um restart, não dois.

```
fly secrets set \
  DATABASE_URL='postgres://worker_banco:A_SENHA_NOVA@HOST:6543/postgres' \
  -a m4-worker-banco
```

```
fly secrets set \
  DATABASE_URL='postgres://worker_banco:A_SENHA_NOVA@HOST:5432/postgres' \
  PGPASSWORD='A_SENHA_NOVA' \
  -a m4-worker-leitor
```

**Duas armadilhas:**

- **Host e porta.** Do passo 1.5. `6543` é o *pooler* em modo transação; `5432` é a
  conexão direta. Os dois workers não usam necessariamente a mesma.
- **Aspas simples, sempre.** Sem elas o shell come caractere e a senha gravada
  não é a que você gerou.

## Passo 4 — conferir

```
fly logs -a m4-worker-banco
fly logs -a m4-worker-leitor
```

O worker do banco tem `RODAR_AO_SUBIR`; se estiver ligado, roda assim que a
máquina sobe. O leitor consulta a fila a cada 30 segundos (`POLL_LEITURA_S`). Em
menos de um minuto os dois dizem se conectaram.

| erro no log | o que é |
|---|---|
| `password authentication failed` | a senha num dos segredos não bate com a do passo 2 — refaça o passo 3 naquele app |
| `Tenant or user not found` | host ou porta errados; em alguns modos do pooler o usuário precisa vir como `worker_banco.PROJETO` |
| `ECONNREFUSED` / timeout | porta trocada (6543 × 5432) |

E rode o `fly secrets list` de novo: **os três digests da tabela do passo 0 têm de
estar diferentes.** Um que ficou igual é um lugar que não foi atualizado.

## ⚠️ O que aconteceu em 31/08 — e por que a janela entre o passo 2 e o 3 importa mais do que eu achava

A rotação funcionou: os três digests mudaram e o `m4-worker-banco` reconectou e
rodou às 20:01, nas três unidades. **Mas o `m4-worker-leitor` ficou fora**, e o
motivo não foi senha.

A sequência no log dele:

```
19:58:53  password authentication failed for user "worker_banco"
19:59:24  password authentication failed  (1ª vez seguida)
19:59:26  password authentication failed
20:00:26  connect ECONNREFUSED 2600:1f14:...:5432      ← mudou de sintoma
```

E, medido de dentro das máquinas às 20:20, com um teste de TCP puro:

| máquina | resultado |
|---|---|
| `m4-worker-banco` | **TCP OK** |
| `m4-worker-leitor` | **ECONNREFUSED** |

Mesmo host, mesma porta, mesmo instante, mesma região. **A conexão nem chega a
mandar senha** — então os segredos do leitor estão certos.

**A explicação que casa com todos os fatos** (hipótese, não certeza): o leitor
insistiu com senha errada três vezes em noventa segundos, e a proteção contra
força bruta do lado da Supabase/AWS **bloqueou o IP de saída daquela máquina**.
O banco nunca errou senha — seu segredo foi atualizado antes da próxima
tentativa — e por isso não foi bloqueado.

Bate com tudo: só a máquina que errou senha está barrada; o erro é recusa de TCP
e não de autenticação; começou exatamente depois da rajada de falhas.

**Como confirmar ou derrubar:** bloqueio desse tipo expira sozinho, em geral em
15 a 60 minutos. O worker já tenta de novo sozinho, com recuo progressivo. Se
voltar sozinho, a hipótese estava certa. Se continuar recusando no dia seguinte,
estava errada — e aí o caminho é recriar a máquina, que ganha IP de saída novo.

### A regra que fica

> **Entre o `alter role` e o `fly secrets set` de CADA app, o worker fica errando
> senha em laço.** Não é só indisponibilidade: é uma rajada de falhas de
> autenticação que pode fazer o IP daquela máquina ser barrado.

Então, na próxima:

1. **Tenha os comandos do passo 3 prontos e colados antes de rodar o passo 2.**
2. Rode `alter role` e, em seguida imediata, os `fly secrets set` — **sem parar
   para ler nada no meio**.
3. Se algum app demorar, **pare o worker antes** (`fly machine stop`) e suba
   depois de atualizar o segredo. Máquina parada não erra senha.

O item 3 é o que teria evitado o problema inteiro.

## Passo 5 — me avise

Eu confiro do meu lado: que o papel existe e está válido no `pg_roles`, e que o
worker voltou a gravar — uma leitura de teste basta. **Não me mande a senha.**

---

## O que eu já conferi na sua máquina

- **Não há `.env`** na pasta `worker-banco`.
- **Não há repositório git** ali — então a senha nunca foi para histórico de commit.
- Os quatro arquivos que contêm `postgres://worker_banco:…` (`worker-banco.js`,
  `LEIA-ME.md` e dois `.bak`) guardam a palavra **`SENHA`** como marcador de
  lugar, não a senha de verdade. Conferi pelo formato — comprimento e classe de
  caractere —, sem imprimir o valor.
- O `worker-banco.js` tem uma **guarda de usuário** (linha ~373): se a
  `DATABASE_URL` não vier com `worker_banco`, ele recusa e diz. Boa notícia para
  esta rotação — URL montada errada não passa despercebida.

Ou seja: o único vazamento conhecido é o do transcript. Girar resolve.

## Depois

Vale ligar um lembrete de rotação — a cada 6 meses, ou imediatamente sempre que
uma senha apareça em qualquer lugar que não seja o gerenciador. E o
**certificado A1 do Santander da RDP vence em 21/11/2026**: renovar em meados de
outubro, na mesma disciplina.

