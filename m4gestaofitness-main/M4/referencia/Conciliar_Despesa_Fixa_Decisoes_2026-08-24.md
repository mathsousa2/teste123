---
tipo: referencia
area: finance
---

# Conciliar contra despesa fixa e cadastro — o modelo e as decisões

**24/08/2026.** Escrito depois de o Gustavo notar que conciliar o boleto da
contabilidade contra a linha Contabilidade mostrava `690,87 → 1.380,87` — dobrando
um valor que a fixa já colocava no DRE.

**Nada nos números de hoje está errado.** A tela de conciliação ainda não escreve
no DRE (*"classificar aqui ainda não muda nenhum número"*). O que dobra é a
**prévia** — ou seja, o modelo que valeria quando a ligação entrasse. Dá para
consertar antes.

## 1. A causa: dois verbos para três relações

A tela oferece **somar** e **substituir**. Mas um lançamento do extrato pode ter
três relações diferentes com uma linha do DRE:

| Relação | O que deve acontecer | Existe hoje? |
|---|---|---|
| **É dinheiro novo** — despesa que ainda não está no DRE | soma | sim (é o padrão) |
| **É o pagamento do que já está lá** — a fixa, o cadastro, o manual | **confirma; o DRE não muda** | **não existe** |
| **É o pagamento, com valor diferente** | decide: só este mês, ou de agora em diante | metade (só "este mês") |

O caso do meio é o **mais comum da base**. As fixas existem justamente porque
essas despesas se repetem: Contabilidade, EVO, Gestor de Tráfego, Social Media,
Jurídico — todas terão uma linha correspondente no extrato todo mês. Com o padrão
marcado em "Somar com a fixa", todas dobram.

## 2. O buraco maior: cadastros não perguntam nada

`fixaPorRow` é montado só com `kind === "fixa"`. Para os cadastros — `locacao`,
`iptu`, `financiamento`, `investimento` — **nenhuma pergunta aparece**: soma
direto.

Junho, Rio das Pedras: Aluguel tem **R$ 45.000,00** vindos de dois cadastros
(ACADEMIA R$ 38.000 + ESTACIONAMENTO R$ 7.000). Conciliar os dois pagamentos de
aluguel do extrato nessa linha levaria a prévia a **R$ 90.000,00**, sem uma
pergunta sequer.

Vale para IPTU (R$ 13.415,57), Financiamentos (R$ 171.256,00) e Investimentos
(R$ 62.830,75) — todas as linhas grandes do DRE.

Confirmação de que o modelo "bateu" tem uso real: **APIA INVESTIMENTOS E ADMI,
R$ 38.000,00 todo dia 15**, em abril, maio, junho, julho e agosto. É o cadastro de
locação da ACADEMIA batendo no centavo, mês após mês.

## 3. Defeito medido: `bool_or` deixa o segundo reescrever o primeiro

`banco_conciliado_por_linha` resolve o "substitui" da linha assim:

```sql
SELECT k.row_id, k.label, sum(k.valor), count(*), bool_or(k.substitui_fixa)
  FROM banco_conciliacoes k
 ...
 GROUP BY k.row_id, k.label
```

`bool_or` significa: **se qualquer um dos lançamentos disser "substituir", a linha
inteira substitui.** Numa linha com dois pagamentos, a resposta dada no segundo
reescreve, em silêncio, o tratamento do primeiro. Isso é defeito, não desenho.

## 4. Tolerância — DECIDIDO

> **Diferença de até R$ 0,99 conta como "bateu".** (Gustavo, 24/08)

Formalmente: `abs(valor_pago − valor_esperado) <= 0,99`, nos dois sentidos —
pagar a menos e pagar a mais.

Cobre o caso real que motivou a conversa (fixa R$ 690,87 contra pagamento de
R$ 690,00, diferença de R$ 0,87) e arredondamento de centavos, sem deixar passar
desvio de verdade.

Nota deliberada: a tolerância é **em reais, não em porcentagem**. Numa fixa de
R$ 690 ela é folga real; num aluguel de R$ 45.000 ela é praticamente exatidão — o
que está certo, porque aluguel é contrato, não estimativa.

**Cuidado que a tolerância cria.** Diferença pequena e repetida não é
arredondamento, é padrão. Se todo mês a mesma linha fica R$ 0,87 abaixo, são
R$ 10,44 por ano naquela linha, invisíveis um a um. A auditoria de Despesa deve
contar **quantas vezes** uma linha caiu dentro da tolerância e **em que sentido** —
sempre a menos é sinal, não ruído.

## 5. As quatro situações de dois pagamentos numa fixa

| Situação | Exemplo | O que deve acontecer |
|---|---|---|
| **Pagamento dividido** | 345,00 + 345,87 = 690,87 | Juntos são o pagamento: **validam** a fixa, não somam. O sinal é a soma bater (dentro de R$ 0,99). |
| **Dois meses no mesmo mês** | a franqueadora — ver seção 6 | Cada um na **sua competência**. Nenhum soma. |
| **Pagamento duplicado** | dois de 690,87 no mesmo mês, mesma nota | **Apontar.** Não soma nem valida — é dinheiro saindo duas vezes. |
| **Duas despesas distintas** | a fixa do contador + uma taxa extra dele | Soma legítima. |

O que separa a primeira da terceira é a mesma conta: **quantas vezes a fixa cabe
na soma dos lançamentos**. Um modelo que só soma nunca consegue avisar do
pagamento duplicado.

## 6. O caso canônico da competência — CONFIRMADO PELO GUSTAVO

Medido no extrato da Rio das Pedras:

| Dia | Complemento | Valor |
|---|---|---|
| 01/07/2026 | ACADEMIA GAVIOES FRANQUEA | −25.747,86 |
| 27/07/2026 | ACADEMIA GAVIOES FRANQUEA | −23.875,22 |

E no DRE: **junho R$ 25.825,71** (royalties 23.825,71 + FPP 2.000,00) e
**julho R$ 25.000,00** (royalties 23.000,00 + FPP 2.000,00).

> **Gustavo, 24/08:** *"essa despesa do dia 01 na verdade pertencia ao mês de
> junho, mas houve um erro com a franqueadora e o valor só caiu no mês seguinte."*

Deixou de ser dedução. **É o caso canônico da escolha de competência**: sem ela, os
dois boletos entram em julho, julho fica com R$ 49.623,08 contra R$ 25.000,00 de
DRE, e junho fica para sempre sem pagamento conferido — apesar de ter a despesa
lançada.

## 7. Decisões

**1. A conciliação pode escrever no cadastro da fixa? — DECIDIDO**

> **Fica pendente; o Gustavo aprova.** (24/08)

A conciliação **não escreve** no cadastro. Quando o valor pago diverge do
cadastrado e o Gustavo marca "de agora em diante", a tela registra uma
**sugestão pendente**. Em Cadastros aparece a fila — *"3 fixas mudaram de valor"* —
com antes e depois, e cada uma é aprovada ou recusada explicitamente. Só a
aprovação cria a nova vigência em `extras`.

Motivo da escolha: a conciliação é tela de **volume** (1.932 lançamentos na fila).
Volume e alteração de cadastro não podem dividir a mesma tecla — um clique errado
valeria para todos os meses seguintes.

**2. Destravar a escolha de competência? — AINDA EM ABERTO**

O banco já aceita: `competencia_ano` e `competencia_mes` são parâmetros de
`banco_conciliar`. É só a tela que sempre passa o mês do seletor Período.
Destravar = um campo na barra, já preenchido com o mês da tela, mexido só quando
for pagamento atrasado.

Depois da seção 6, a necessidade está demonstrada com caso real e confirmado.

## 8. Sino de notificações no Finance — pedido do Gustavo (24/08)

> *"o M4 Care equipamentos tem um sino de notificação, não seria bom termos um no
> Finance para termos essas notificações até que sejam resolvidas ou apagadas
> manualmente pelo usuário?"*

**O que existe no Care:** `care_notifications` — uma linha por destinatário
(fan-out), com `read_at`, consulta a cada 60 s (`refetchInterval: 60_000`), sem
realtime, contagem de não lidas feita no cliente sobre as 50 últimas. Componente
`src/components/care/NotificationsBell.tsx`, montado só em
`src/routes/care.equipamentos.tsx` — não há shell compartilhado do Care.

**Detalhe que vale copiar:** a RPC `care_refresh_preventiva_notifs` **re-marca a
notificação como não lida quando o número piora** (`read_at = NULL` se
`total > prev_total`). Pendência que agrava volta a chamar atenção.

**Por que não dá para reusar a tabela como está:** o nome é `care_*`, não existe
coluna de módulo, os links são chaves do domínio Care (`link_machine_id`,
`link_occurrence_id`), e a policy de INSERT chama `care_can_access_unit()`, que
consulta `care_user_roles` — um usuário só-Finance não passaria. Ou generaliza
(coluna `module` + link genérico `link_kind`/`link_id`) ou cria uma tabela
paralela espelhando o desenho.

**O que o pedido acrescenta ao que o Care faz:** o Care **não tem** apagar. Não há
UI de excluir nem policy de DELETE — só "marcar como lida". O pedido é de
notificação que **persiste até ser resolvida**, com descarte manual. Para o Finance
isso é mais importante que no Care, porque o que ele precisa avisar não são
eventos, são **pendências**:

- fixa que mudou de valor, esperando aprovação (decisão 1)
- pagamento duplicado detectado
- crédito no banco sem venda correspondente no EVO
- linha que caiu dentro da tolerância de R$ 0,99 várias vezes seguidas, sempre no
  mesmo sentido (seção 4)
- importação que terminou em erro

**Ressalva de segurança:** a policy de INSERT do Care é deliberadamente frouxa —
qualquer usuário autenticado pode criar notificação para qualquer `user_id` se
`unit_id` for NULL. Isso faz o fan-out funcionar sem server function, mas não deve
ser copiado às cegas para o Finance, onde o extrato bancário está em jogo.

## 9. Carência de royalties — e a lição que ela ensina

Varrendo todos os débitos acima de R$ 18.000 de abril a agosto na Rio das Pedras,
**os dois únicos pagamentos à franqueadora em cinco meses estão ambos em julho**.
Abril, maio e junho não têm nenhum, com extrato completo nos três (467, 425 e 484
linhas). Levantei isso como possível achado.

> **Gustavo, 24/08:** *"porque estávamos em período de carência de royalties."*

Explicação legítima. **Não é achado.** Fecha a pergunta.

### A lição, que vale mais que o caso

É a **segunda vez** que um fato normal do negócio pareceria fraude para uma
auditoria ingênua. A primeira foi o *Crédito de venda* de R$ 139,00 — método de
cobrança irregular, mas **não é dinheiro**, então nunca apareceria no extrato e
viraria falso positivo todo mês.

**Uma auditoria que grita errado é desligada.** Então o desenho precisa de um lugar
para registrar o que é esperado, e são dois tipos diferentes:

1. **Regra cadastrada** — a carência é isto: um período com início e fim em que a
   obrigação não existe (ou existe pela metade). O cadastro de Royalties e Fundo de
   Propaganda precisa de **percentual + vigência + carência**, do mesmo jeito
   versionado das fixas. Com isso, a auditoria não aponta os meses de carência
   porque *sabe* que não havia o que pagar.
2. **Exceção anotada** — para o que não vira regra, como o erro da franqueadora que
   empurrou junho para julho. Uma nota presa ao lançamento, com autor e data, que
   faz a exceção parar de aparecer sem apagar o rastro.

Sem os dois, cada mês de carência entra na lista como "royalty não pago" e a lista
inteira perde credibilidade.

**Insumo novo que isto cria, e que depende do Gustavo:** as datas de início e fim
da carência de royalties, por unidade, e se ela foi total ou parcial.

## 10. O que muda no SQL quando isto for construído

O `bool_or` da seção 3 tem de sair. O tratamento da fixa deixa de ser um booleano
por lançamento e passa a ser uma decisão **por linha e por mês** — validar,
substituir neste mês, ou somar. Provavelmente uma coluna nova em
`banco_conciliacoes` com três valores em vez de `substitui_fixa` booleano, mais a
mesma ideia estendida a cadastro, não só a fixa.

Mais a fila de sugestões da decisão 1, a tabela de notificações da seção 8, e o
cadastro de carência da seção 9.

