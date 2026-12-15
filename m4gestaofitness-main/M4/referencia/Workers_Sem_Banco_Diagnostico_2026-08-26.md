---
tipo: referencia
area: banco
---

# Os dois workers perderam o Postgres — e o que apareceu depois

**26/08/2026.** Duas coisas separadas, uma atrás da outra. A primeira **se
resolveu sozinha**. A segunda está em aberto e tem conserto conhecido.

---

## PARTE 1 — A queda de rede (resolvida sozinha, ~60 minutos)

### O fato

Os dois workers da Fly pararam de falar com o Postgres do Supabase por volta das
**23h05 UTC de 25/08** e voltaram por volta das **00h05 UTC de 26/08**. Não foi o
worker novo, não foi credencial, não foi nada criado naquele dia.

| Hora (UTC) | O quê |
|---|---|
| 22:02:12 | `m4-worker-banco` — última sincronização com `terminou ok` |
| 22:40 | dois documentos entram na fila do leitor |
| **23:05:09** | `m4-worker-banco` — `ERRO NÃO TRATADO: read ETIMEDOUT` |
| 23:06:45 | `m4-worker-leitor` — **primeira** tentativa após boot limpo já dá `ECONNREFUSED` |
| 23:48:18 | `m4-worker-banco` — `Query read timeout`, recuando 120s |
| **00:05:58** | **o leitor conecta**, pega o documento 1 |
| 00:06:06 | pega o documento 2 — mesma rodada, `MAX_DOCS_POR_RODADA=3` |

Os dois usam **exatamente a mesma URL** — conferido dentro de cada máquina,
imprimindo só o que vem depois do `@`:

```
leitor : db.umwcyhvhtukgknhrvvee.supabase.co:5432/postgres
banco  : db.umwcyhvhtukgknhrvvee.supabase.co:5432/postgres
```

### O Postgres nunca saiu do ar — medido, não suposto

| Pergunta | Resposta |
|---|---|
| `pg_postmaster_start_time()` | 25/06 — **61 dias** de pé, sem reinício |
| `pg_conf_load_time()` | 05/08 — **20 dias** sem recarga de configuração |
| `pending_restart` | 0 |
| `inet_server_addr()` / porta | `2600:1f14:131e:fd02:6744:fd1c:339b:a84a` : `5432` |
| `listen_addresses` | `*` |
| `worker_banco` | `rolcanlogin = true`, `rolconnlimit = -1`, sem validade |

O endereço que o Postgres declara como seu é **exatamente** o que o leitor
tentava. Nada mudou dentro do banco — se tivesse mudado regra de acesso, o
`pg_conf_load_time` teria mudado junto. **O bloqueio estava acima do Postgres, na
camada de rede**, e passou sozinho.

### Hipóteses derrubadas, e como

| Hipótese | Como morreu |
|---|---|
| Bloqueio temporário por senhas erradas acumuladas | `ECONNREFUSED` na **primeira** tentativa após boot limpo, 23:06:45. Nasceu recusado |
| Problema da máquina nova / origem nova | O worker do banco caiu **antes**, 23:05:09 |
| O banco usa pooler e o leitor não | As duas URLs são idênticas, lidas dentro de cada máquina |
| Endpoint direto derrubado ou migrado | 61 dias de uptime, `listen_addresses = *`, endereço confere |
| Incidente do fornecedor | Fly sem incidente em `gru`; Supabase com `sa-east-1` operacional |
| Cota estourada do projeto | Banco 31 MB, Storage 165 MB. Longe de qualquer teto |
| Trocar para o pooler resolveria | Não resolveria se a causa fosse Network Restrictions: *"Network restrictions apply to all connection routes, whether pooled or direct"* |

### O que fica de lição

Voltou sem intervenção, então provavelmente foi rota entre `gru` e a AWS. **Não
foi diagnosticado com certeza** — se repetir, o par de conferências é: a tela
*Database Settings → Network Restrictions* no Supabase, e

```
nc -vz db.umwcyhvhtukgknhrvvee.supabase.co 5432
```

de fora da Fly. Não passa lá também → é o Supabase. Passa → é só a Fly.

---

## PARTE 2 — O download do Storage: HTTP 400 (em aberto)

Assim que conectou, o leitor pegou os dois documentos e os dois falharam **na
mesma linha**:

```
ocr_status : erro
ocr_erro   : não consegui baixar o arquivo (HTTP 400)
paginas    : null      lidas: 0
```

### O que está provado daqui

1. **O objeto existe e o caminho bate.** `legal_documentos.storage_path` casa
   exatamente com `storage.objects.name`, para os dois:
   `72e1ec95-…/1-Aditivo-RDP.pdf` (21,8 MB) e
   `72e1ec95-…/2-Contrato-Locacao-RDP.pdf` (90,3 MB).
2. **Nesse endpoint, 400 é o código de credencial recusada.** Buscando a
   **mesma URL** sem nenhum cabeçalho de autenticação, o Supabase devolve
   exatamente **HTTP 400** — não 401, não 403, não 404.
3. **As variáveis estão setadas.** Se `SUPABASE_URL` ou `SUPABASE_SERVICE_ROLE`
   faltassem, o `agenda-leitor.js` teria parado no laço que avisa
   *"PARADO — faltam variáveis"*. Não parou.
4. **A URL montada está correta.** `encodeURIComponent` não altera nenhum
   caractere desses caminhos; a URL do worker é idêntica em forma à que devolveu
   400 para mim.

**Conclusão:** a variável existe, mas o **valor** não é aceito pelo Supabase.

### As duas causas prováveis

- **Quebra de linha em 80 colunas.** A chave `service_role` tem ~220 caracteres e
  foi a mesma armadilha que quebrou todos os outros valores longos na noite de
  25/08.
- **Chave `anon` no lugar da `service_role`.**

O conserto é o mesmo nos dois casos.

### Conferir (dentro da máquina, sem revelar a chave)

```
fly ssh console -a m4-worker-leitor
```
```
node -p "process.env.SUPABASE_SERVICE_ROLE.length"
```
```
node -p "JSON.parse(atob(process.env.SUPABASE_SERVICE_ROLE.split('.')[1])).role"
```

Comprimento bem abaixo de ~200 → truncada. Papel `anon` → chave errada.

### Consertar (no Mac, à prova de quebra de linha)

Copiar a `service_role` em *Project Settings → API* **pelo botão de copiar** —
nunca selecionando o texto à mão, que é onde a quebra entra. Depois:

```
A=m4-worker-leitor
{ printf SUPABASE_SERVICE_ROLE=; pbpaste; echo; } | fly secrets import -a $A
```

A chave nunca aparece na linha de comando: sai da área de transferência direto
para o `stdin` do `fly`. O `import` já reinicia a máquina sozinho.

```
fly secrets list -a m4-worker-leitor
```

### Depois do conserto: os documentos NÃO voltam sozinhos

Ficaram em `erro`, e `legal_worker_pegar()` só pega `pendente`. O resgate de 15
minutos só cobre `rodando`. Precisa de empurrão explícito:

```sql
update legal_documentos
   set ocr_status='pendente', ocr_erro=null, ocr_inicio=null, ocr_heartbeat=null
 where ocr_status='erro';
update legal_contratos set status='recebido' where status='erro';
```

---

## Dívidas que este episódio expôs

1. **Os dois agendadores calam depois da primeira falha.** O log do leitor termina
   em *"recuando: próxima tentativa em 60s"* às 23:10:39 e não fala mais; o do
   banco fica 43 minutos mudo. Continuam tentando — o banco confirma — mas o log
   deixa de servir para saber se ainda estão fora. Já estava anotado como dívida
   antes de fazer falta. Fez falta.
2. **Falha de infraestrutura e falha de conteúdo terminam no mesmo lugar.** "Não
   consegui baixar (HTTP 400)" e "nenhuma página produziu texto" viram os dois
   `ocr_status = 'erro'`, e nenhum dos dois é retentado. O primeiro é transitório
   e merecia voltar para a fila sozinho; o segundo não. Falta essa distinção.
3. **Ninguém percebe que a fila parou.** Documento em `erro` some do fluxo sem
   avisar. A tela mostra o estado se alguém olhar; não existe olhar automático.

