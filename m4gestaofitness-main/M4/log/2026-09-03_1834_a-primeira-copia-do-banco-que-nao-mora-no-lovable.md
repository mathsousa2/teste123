---
data: 2026-09-03 18:34 UTC
titulo: A primeira cópia do banco que não mora no Lovable
estado: FEITO E CONFERIDO, falta gravar no Mac (dispositivo offline)
---

## O que foi feito

- Executada a **Fase 0** do `M4/Plano_Retomar_Supabase_2026-09-03.md`: a primeira cópia
  dos dados do M4 **sob o controle do Gustavo**. Até hoje não existia nenhuma — o projeto
  Supabase `umwcyhvhtukgknhrvvee` pertence ao Lovable e a conta dele não abre o painel.
- 20 arquivos, **72.457.998 bytes**, compactados em **6.471.032 bytes**
  (`backup-supabase-2026-09-03.zip`, razão 11:1).
- Entregue no chat. ⚠️ **Ainda não gravado em `~/Downloads/Contratos/backup-supabase/`** —
  o Mac ficou fora do ar durante toda a sessão (`device_bash` recusou quatro vezes).

## A conferência — o número que importa

- **111.667 linhas no banco · 111.667 linhas na cópia · zero divergência**, tabela a tabela.
- **81 das 82 tabelas** têm arquivo de dado. ⭐ **A única de fora é
  `care_phone_verifications`, e ela está vazia no banco** — o `CREATE TABLE` dela está no
  esquema, e um restore a recria vazia, que é o certo.
- Esquema conferido contra o `pg_catalog`, item por item: **82** `create table`, **9**
  `create type`, **295** `add constraint`, **100** `create index`, **135**
  `create function`, **33** `create trigger`, **82** `enable row level security`, **159**
  `create policy`. Todos batem.
- Storage: **126 caminhos**, **212.526.056 bytes** somados — 123 em `care-photos`, 3 em
  `legal-contratos`. Os três PDFs dos contratos são **151 MB dos 203 MB**.

## ⚠️ Dois erros meus, no plano que eu mesmo escrevi hoje de manhã

- **O plano diz 39 triggers. São 33.** Os **371** que o `pg_trigger` devolve incluem os
  internos de chave estrangeira, que o Postgres cria sozinho e ninguém escreve à mão.
  Eu contei a coluna errada e não conferi.
- **O plano diz «100 índices» como se fossem todos. São 100 avulsos de 212.** Os outros
  **112** nascem das constraints. **Nada falta no arquivo de esquema** — o que estava
  errado era a contagem no plano.
- ⭐ **A lição é a de sempre e eu repeti mesmo assim: número que não foi medido na hora não
  é medida.** Os dois números do plano vieram de uma consulta rápida que eu não reli.

## A decisão do `raw`, com a medida que a sustenta

- `evo_checkin_dump`, `evo_deposit_dump`, `evo_venda_dump` e `evo_venda_item_dump` têm uma
  coluna **`raw jsonb`** com o payload cru da API da EVO, **duplicado ao lado das colunas
  já interpretadas**. **Ficou de fora da cópia.** Três razões, medidas:
  1. 🔴 **Nenhuma das 135 funções do banco lê `raw`** — conferido com `pg_get_functiondef`.
  2. **É a resposta da própria API da EVO** — reimportável na origem, por definição.
  3. **Pesa 63 MB dos ~88 MB**: `raw` do checkin **18 MB**, do deposit **45 MB**.
- ⏳ **Se o Gustavo quiser o `raw` também, são mais ~15 consultas.** O que ficou de fora é
  rastro forense, não dado de operação.

## O que a cópia **não** tem, e por quê

- 🔴 **Os 126 arquivos do Storage.** Só os caminhos (`09_arquivos_lista.tsv`). Baixar exige
  a chave `service_role`, que é credencial. **Eu não pego credencial.** Escrevi o
  `09_baixar_arquivos.sh`, idempotente e com conferência de tamanho; **quem roda é ele.**
- 🔴 **Os 6 segredos do Vault.** Só os nomes. Não li o conteúdo.
- 🔴 **Nenhum hash de senha.** Dos 16 usuários ficaram `id`, `email`, data e provedor.
  ⭐ **O que importa são os `id`** — `user_roles`, `user_units`, `legal_user_roles`,
  `conferido_por` e `devolvido_por` apontam para eles; recriar com o mesmo `id` preserva
  tudo, e cada um redefine a senha pelo «esqueci minha senha».
- ⭐ **`evo_credentials` foi aberta e conferida: não guarda segredo nenhum** — só um
  `secret_id` que aponta para o Vault. A cópia dela é inofensiva.

## Achados menores que valem ficar escritos

- ⚠️ **21 tabelas vazias foram gravadas como `null`, não `[]`.** Um script de restore tem
  de tratar `null` como lista vazia, senão quebra.
- ⭐ **Os `id` das duas tabelas grandes da EVO são densos e contíguos** —
  `evo_checkin_dump` 16873..68864 = exatamente 51.992, `evo_deposit_dump` 1950..39250 =
  exatamente 37.301. Por isso a paginação foi por faixa de `id`, e não por `offset`: com
  worker escrevendo em paralelo, `offset` perde ou duplica linha e ninguém percebe.
- ⚠️ **O MCP do Lovable caiu duas vezes no meio** (`session expired`, `request_cancelled`)
  e a consulta de 10.000 linhas do deposit foi cancelada por peso. **6.000 por página
  passou sempre.**
- ⭐ **O truque do estouro para arquivo continua sendo o que torna isto viável:** resultado
  grande do `query_database` é salvo num arquivo do meu contêiner e o `jq` extrai **sem
  passar pelo meu contexto**. 72 MB de dado por ~20 chamadas.

## Pendências que esta sessão deixa

- ⏳ **Gravar o zip em `~/Downloads/Contratos/backup-supabase/`** quando o Mac voltar.
- ⏳ **Rodar o `09_baixar_arquivos.sh`** — é o único passo da Fase 0 que depende dele.
- ⏳ **Fase 0.5: as 4 perguntas ao suporte do Lovable.** ⚠️ **A terceira — qual é a política
  de backup e retenção do Lovable Cloud hoje — vale ser feita mesmo que a migração nunca
  aconteça**, porque hoje ninguém sabe a resposta.
- ⚠️ **Esta cópia não é backup automático.** Envelhece a partir de agora, e refazer é o
  mesmo trabalho de hoje.
