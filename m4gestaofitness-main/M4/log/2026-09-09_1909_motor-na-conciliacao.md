---
data: 2026-09-09
titulo: O motor entra na conciliação — a ponte cadastro → destino, e três céticos
estado: commitado em `10001cd1`, ramificação `saldo-e-contrapartes`, nada no `main`
---

## O que se decidiu

- **O andaime NÃO vira tela.** A pergunta era «a tela do andaime vai para
  conciliação?». A resposta medida é não: `/finance/conciliacao` já tem o
  «Selecionar vários», os quatro destinos com teclas 1–4, `banco_conciliar_lote`
  gravando tudo-ou-nada e o Desfazer por lote. O que faltava não era tela, era
  **achar o lote**. O andaime virou um painel de sugestões acima da lista.
- **Um cartão é uma seleção já feita.** «Marcar os 17» enche a mesma `sel`,
  escolhe o mesmo destino, e para. Nenhum caminho de gravação novo.
- **A pessoa continua confirmando** (§9). Não existe função que grave no código
  novo.

## A ponte `extras` → conciliação

`extras.row_id` tem duas naturezas e `banco_conciliacoes.row_id` também, pela
mesma divisa (`chaveDre`, `banco.ts:306`). **São as mesmas duas**: grupo →
destino `extra` com o rótulo do cadastro; linha → destino `linha`. Não havia
vocabulário a inventar — a descoberta foi que o problema já estava resolvido em
dois lugares que não se conheciam.

Ela **decide pelo id** e usa o `kind` como conferência: discordância é recusa.

## Medições

- SCHEMA: **8 grupos, 46 linhas, nenhum id nos dois lados.** É o que torna a
  decisão pelo id segura, e há teste congelando.
- `extras`: 60 cadastros. Todo `row_id` de `despesa`/`entrada` é grupo; todo o
  resto é linha. Zero exceções.
- `banco_conciliacoes`: **vazia**. Nenhum dos buracos abaixo já custou dinheiro.
- `banco_conciliar` (SQL): **não valida `row_id` de forma nenhuma** — insere o
  texto que recebe.
- Suíte: 85/1064 → **87/1115**, conferida por `git archive` + `bun install
  --frozen-lockfile` em pasta limpa.

## Erros do assistente

- **Tratei `fixa` como GRUPO «por precaução».** Medido: os 10 `row_id` dos 13
  cadastros `fixa` de produção são todos LINHA, e `combine.ts:81` +
  `combineEntries` + `sumGroup` os consomem como linha crua. A precaução
  apontava para o lado errado. ⚠️ **Precaução que aponta para o lado errado não
  é segurança: é palpite com roupa de humildade.** A saída honesta não era
  escolher o lado mais tímido — era perguntar ao dado e recusar quando ele não
  responde.
- **Deixei `rowIdEhGrupo` como booleano.** Um booleano só diz «é grupo» e «não é
  grupo», e «não é grupo» era lido como «é linha»: id inexistente virava linha
  **por omissão** — o mesmo defeito da versão por `kind`, entrando por outra
  porta. O campo saiu.
- **A conferência do `kind` era metade da guarda.** Eu tinha uma lista só
  (`KINDS_DE_GRUPO`) e tratava o resto como linha. Um `kind` desconhecido — o
  `trabalhista` que a folha vai trazer — com um `row_id` que por acaso fosse
  linha **passava**. Meu próprio teste não pegava, porque usava um `row_id` de
  grupo. Quem achou foi um cético.
- **Não conferia a unidade em lugar nenhum.** `lerCadastro` casa por valor, mês
  e direção; `banco_conciliar` tira o `unit_id` da CONTA. Um débito de Rio das
  Pedras casaria com um cadastro da Aricanduva, com justificativa descrevendo
  outra academia. Agora a unidade é parâmetro obrigatório — e usa a unidade
  **efetiva** (`meta.paid_by_unit_id` sobrepõe em financiamento), não uma versão
  simplificada da regra do DRE.
- **Verifiquei o commit com `node_modules` por symlink** e recebi 2 falhas
  falsas de resolução de alias. Quase reportei como defeito do commit. A forma
  certa é `bun install` na pasta limpa, e foi ela que deu 87/1115 verde.

## O que os céticos derrubaram e ainda está aberto

Nada disso é do código novo; são achados sobre o que já existe.

- 🔴 **`banco_conciliacoes_destino_ck` aceita CINCO destinos** — `linha`,
  `extra`, `fora`, `evo` e **`cadastro`** —, o tipo TS conhece quatro, e
  `banco_conciliado_por_linha` lê só `('linha','extra')`. Existe destino
  gravável e invisível para o DRE.
- 🔴 **Dinheiro com destino `extra` não tem seção «Conciliado neste mês»** em
  lugar nenhum do painel do DRE: o painel consulta o mapa por `row.id`, que
  nunca é id de grupo. É justamente para onde despesa/entrada vão.
- ⚠️ **O `label` colapsa na volta.** `conciliacao.tsx:1044` faz
  `m.set(chave, { ...l, valor: ant.valor + l.valor })` — o **último** rótulo
  vence, e o total dos 13 cadastros de `manut` aparece com o nome de um deles.
- ⚠️ **`custom_rows` apagada deixa conciliação órfã**: sem FK em `row_id`, o
  dinheiro fica carimbado numa chave que o DRE não mostra.
- ⚠️ **`extras.row_id` não tem CHECK de comprimento**: `''` e `'   '` são legais
  no banco. O TypeScript recusa; o banco, não.
- ⭐ **As linhas `kind='financiamento'` da tabela `extras` nunca chegam à tela**
  — `extras.server.ts:21` as descarta e as substitui por linhas sintéticas de
  `financiamento_parcelas`, que carregam também `row_id: 'amortizacao_extra'`.
  Toda medição feita direto na tabela descreve dado que o app não usa.

## O que o andaime ensinou, ao ser auditado

- **`fichaDa` nunca consulta o cadastro.** E a frase mais honesta da tela —
  «não achei contrato, nem cadastro, nem repetição que explique», em 73 linhas e
  R$ 105.277,21 — é a que mais mente: não existe consulta a cadastro nenhum ali.
  O cadastro explica 20 linhas e R$ 316.486,69, 57% do mês.
- **As heurísticas saem com `sabe: true`**, isto é, com botão de confirmar em
  lote — enquanto `ordem.ts` classifica essas mesmas fontes como **pista**, que
  por definição não se confirma em lote. Três PIX de R$ 100 no mesmo dia viravam
  «folha, confirme os 3».
- ⭐ **«Não é o que extrair do andaime: é o que o andaime deveria estar
  chamando.»** `ordem.ts` e `fonteCadastro.ts` já formalizam a mesma cadeia,
  com `degrausMudos` e a distinção prova × pista que o andaime não tem.
