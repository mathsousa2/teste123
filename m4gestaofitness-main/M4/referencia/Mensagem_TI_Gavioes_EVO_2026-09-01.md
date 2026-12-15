---
tipo: referencia
area: evo
---

# Mensagem para o TI da Gaviões — versão final, 01/09/2026

**O que mudou desde a primeira versão:** saiu o pedido de `/api/v1/bank-accounts` (provamos que
não precisamos — o nome do banco já vem dentro do recebível) e a pergunta do webhook subiu de
lugar, porque a resposta dela decide como a gente vai construir a próxima etapa.

**Sobraram 5 pedidos e 4 devoluções.** Mande só uma das duas versões.

---

## Versão WhatsApp

> Bom dia! Tudo certo?
>
> Rodei o teste de novo hoje de madrugada, caminho por caminho, nas três chaves. Primeiro a boa
> notícia: **está quase tudo aberto** — Rio das Pedras com 24 de 34, Aricanduva e Taipas com 23.
> Obrigado, viu? Já deu para começar a conferência dos check-ins de Wellhub e TotalPass, que era
> o que mais me preocupava.
>
> Conferi item por item na documentação oficial da EVO antes de te mandar, para não pedir nada à
> toa — **cortei quatro coisas que eu ia pedir e descobri que não precisa.** Sobrou pouco:
>
> **1) Nas três unidades — `/api/v3/membermembership`**
> É o que liga cada aluno ao plano dele. Eu já enxergo a tabela de planos e já enxergo os
> recebíveis, mas não consigo ligar um ao outro — então não dá para conferir se o preço cobrado
> bate com o da tabela. **Se for para liberar uma coisa só, é esta.**
>
> **2) Uma em cada unidade — e repara no detalhe**
>
> • `/api/v1/payables` (contas a pagar) — falta **só na Taipas**
> • `/api/v1/voucher` (campanhas) — falta **só na Aricanduva**
> • `/api/v1/bank-accounts` — falta **só na Rio das Pedras** (esse eu **não** preciso mais, mas
>   deixo aqui porque ajuda a mostrar o padrão)
>
> **Cada um falta numa unidade diferente.** Parece que a liberação foi item a item e escapou um em
> cada chave — vale conferir se as três ficam iguais no final. O `payables` da Taipas é o que mais
> dói: hoje a despesa dela é 100% digitada à mão, linha por linha, todo mês.
>
> **3) Se der, e sem pressa** — `/api/v2/invoices/get-invoices` (notas fiscais) e
> `/api/v1/service` (catálogo de serviços), nas três.
>
> **4) E a pergunta mais importante: a EVO tem webhook (`/api/v1/webhook`). Ele está disponível no
> nosso perfil?**
> Pergunto porque estou decidindo agora como fazer a atualização automática. **Se o webhook
> estiver liberado, eu paro de ficar varrendo a API e passo a só receber o aviso quando algo
> acontece** — pega muito menos no servidor de vocês. Se não estiver, eu programo uma varredura de
> madrugada. Qualquer resposta serve, só preciso saber para não construir a coisa errada.
>
> E o de sempre: **é tudo leitura, todo GET. Não escrevemos nada no EVO.**
>
> Valeu demais!

---

## Versão e-mail ou ticket

> **Assunto:** EVO API — últimos itens de liberação e uma pergunta sobre webhook (Rio das Pedras,
> Aricanduva e Taipas)
>
> Bom dia!
>
> Primeiro o retorno: **a liberação anterior funcionou.** Rodei a sonda dos 34 caminhos do nosso
> catálogo nas três chaves hoje, 01/09, entre 04h11 e 04h16:
>
> | Unidade | Caminhos que respondem |
> |---|---|
> | Rio das Pedras | 24 de 34 |
> | Aricanduva | 23 de 34 |
> | Taipas | 23 de 34 |
>
> Antes de escrever, conferi cada item contra a **documentação oficial da EVO**
> (`evo-integracao.w12app.com.br/swagger`). Isso encurtou bastante o pedido: **quatro coisas que
> eu ia pedir saíram da lista**, e detalho no item 5 por quê.
>
> ### 1. Bloqueado nas três unidades
>
> | Caminho | Para quê | Prioridade |
> |---|---|---|
> | `GET /api/v3/membermembership` | **Qual plano cada aluno tem.** Sem ele não dá para conferir preço praticado contra preço de tabela | **Alta** |
> | `GET /api/v2/invoices/get-invoices` | Notas fiscais | Média |
> | `GET /api/v1/service` | Catálogo de serviços | Baixa |
>
> ### 2. Bloqueado em uma unidade só — e cada um numa diferente
>
> | Caminho | Rio das Pedras | Aricanduva | Taipas | Preciso? |
> |---|---|---|---|---|
> | `GET /api/v1/payables` | 200 | 200 | **403** | **sim** |
> | `GET /api/v1/voucher` | 200 | **403** | 200 | **sim** |
> | `GET /api/v1/bank-accounts` | **403** | 200 | 200 | não — ver item 5 |
>
> Como as três chaves receberam a mesma liberação, parece que o ajuste foi feito item a item e
> ficou desigual. **Vale conferir se as três ficam idênticas no final.**
>
> O `payables` da Taipas é o de maior impacto operacional: hoje toda a despesa daquela unidade é
> digitada manualmente, linha por linha, todo mês.
>
> ### 3. A pergunta sobre webhook — e por que ela é urgente para mim
>
> O Swagger mostra `POST /api/v1/webhook`, `GET /api/v2/webhook` e `DELETE /api/v1/webhook`.
> **Esse recurso está disponível para o nosso perfil de integração?**
>
> Estou decidindo esta semana como fazer a atualização automática dos dados. São dois desenhos
> muito diferentes:
>
> - **Com webhook:** vocês nos avisam quando algo acontece e a gente só reage. Praticamente zero
>   carga no servidor de vocês.
> - **Sem webhook:** eu programo uma varredura de madrugada nas três chaves — algo como 400
>   requisições por noite, dentro do limite de 40/min.
>
> **Qualquer uma das duas respostas resolve**, eu só preciso saber antes de construir, para não
> fazer o desenho errado e ter de refazer.
>
> ### 4. Três casos que NÃO são permissão
>
> Registrando para não confundir o diagnóstico de vocês:
>
> - `GET /api/v1/receivables` → **400** nas três. Comportamento esperado: pede filtro de data.
>   Funciona normalmente quando mandamos as datas.
> - `GET /api/v2/management/not-renewed` → **400** nas três, mesma coisa.
> - `GET /api/v1/receivables/receivables-conciliation` → **500** nas três, e
>   `GET /api/v1/receivables/debtors` → **500** na Aricanduva e na Taipas mas **200** na Rio das
>   Pedras, na mesma rodada. Parece instabilidade do lado da EVO, não permissão. Se quiserem abrir
>   chamado, tenho os horários exatos das chamadas.
>
> ### 5. Quatro coisas que eu ia pedir e não preciso mais
>
> - **`/api/v1/sales/sales-items`** — o `/api/v2/sales`, já liberado, traz os itens da venda
>   embutidos (`saleItens`), com desconto, voucher e plano. **Confirmei numa amostra real**, não
>   só na documentação.
> - **`/api/v1/bank-accounts`** — o nome da conta bancária já vem dentro de cada recebível do
>   `/api/v1/receivables`. Não preciso do cadastro à parte.
> - **`/api/v1/employees/permissions`** — o `/api/v2/employees`, já liberado, traz `accessProfile`
>   e `permission` no próprio registro.
> - **`/api/v1/members/latest-transfer`** — o 404 que eu via não era bloqueio: o caminho existe e
>   só faltava parâmetro do nosso lado. **Erro nosso.**
>
> ### Continua valendo
>
> **É tudo leitura, todos os métodos são GET. Não escrevemos nada no EVO** — a API tem métodos de
> escrita (criar venda, cancelar contrato, bloquear aluno) e nós não usamos nenhum, nem queremos.
>
> Obrigado!

---

## Notas para o Gustavo — não mandar junto

- ⭐ **O item 2 é o argumento mais forte:** cada endpoint falta numa unidade diferente. É o que faz
  eles conferirem as três chaves em vez de mexer só numa. **Por isso mantive o `bank-accounts` na
  tabela mesmo dizendo que não preciso** — ele é a terceira perna da prova.
- ⭐ **O item 5 é o que compra credibilidade.** Devolver quatro pedidos por conta própria, um deles
  admitindo erro nosso, muda o tom de "o cliente pede tudo" para "o cliente conferiu".
- ⭐ **A pergunta do webhook agora tem prazo declarado** ("estou decidindo esta semana"). Isso não é
  pressão inventada: é verdade, e é o que a faz ser respondida em vez de ignorada.
- **Não peça `activities`, `workout`, `prospects`, `parking` nem `carts`.** Existem na API, mas não
  servem a nenhuma auditoria do M4 e só engordam o pedido.

