---
tipo: referencia
area: banco
---

# Santander: "Saldo e Extrato" e "Saldo e Extrato V2" — o que foi possível apurar

Data: 25/08/2026
Pergunta que originou: *"pesquise o que é o api santander Saldo e Extrato V2 e qual diferença
para o Saldo e Extrato"* — e a pendência aberta em 21/08 (`Santander_API_Especificacao_Tecnica_2026-08-21.md`):
**"V1 ou V2? Construir contra a versão que será descontinuada é retrabalho garantido."**

---

## Resposta curta

**Não existe documentação pública da V2.** A documentação do portal, atualizada em
**8 de abril de 2026**, descreve exclusivamente a **v1**, e não há nenhum aviso de
descontinuação. O card "Saldo e Extrato V2" aparece na tela de contratação de APIs
mas não tem "Saiba mais" — porque não há página pública para onde apontar.

**Consequência para o nosso build: nada a migrar hoje.** As três unidades estão em v1,
consistentes entre si.

---

## O que a documentação pública descreve (tudo v1)

Portal → Biblioteca de APIs → Saldo e extrato → Documentação
(`developer.santander.com.br/api/documentation/balance-and-statement`).
Host: `https://trust-open.api.santander.com.br`.

| Seção | Endpoint | Paginação | Alcance |
|---|---|---|---|
| Consulta de saldos | `GET /bank_account_information/v1/banks/{bank_id}/balances/{balance_id}` | — | Santander + Open Finance |
| Consulta de extrato | `GET /bank_account_information/v1/banks/{bank_id}/statements/{statement_id}` | `_limit` máx **50** + `_offset` | Santander + Open Finance |
| Extrato de lançamentos **efetivos** | `GET /bank_account_information/v1/transactions/{transaction_id}` | `_limit` máx **750** + `_nextPage` | **Só contas Santander** |
| Extrato de lançamentos **provisionados** | `GET /bank_account_information/v1/provisioneds/{provisioned_id}` | `_limit` máx **750** + `_nextPage` | **Só contas Santander** |

Há ainda uma seção "Listagem de contas" (não lida em detalhe).

- `bank_id` = CNPJ do banco, 14 dígitos. Santander = `90400888000142`.
- `statement_id` / `balance_id` / `transaction_id` / `provisioned_id` para contas Santander =
  **agência (4) + "." + conta (12) = 17 caracteres**. Ex.: `0001.000010331607`.
- Para outras instituições via Open Finance, o identificador é o `accountId` que o
  Open Finance devolve — **sem formato fixo**, pode ser um hash.
- `_content` traz: `creditDebitType`, `transactionName`, `amount`, `transactionDate`.
- `_pageable` traz `_totalRecords` (limitado a 750) e, havendo mais páginas, o objeto
  `paging` que vira o `_nextPage` da chamada seguinte.

### Duas frases da documentação que importam para nós

1. **"Deve ser unificado com a consulta ao Extrato de Lançamentos Provisionados para uma
   visão completa do extrato."** — está escrito nas duas seções, efetivos e provisionados.
   Nosso worker lê **só `/transactions`** (efetivos). Ver "Ponto em aberto" abaixo.

2. **Erro 422 é sobrecarregado.** A documentação diz: *"Em caso de erros na comunicação do
   Santander com outras instituições financeiras, será retornado um erro genérico 422."*
   Foi o mesmo 422 que recebemos em 24/08 lendo a conta da Taipas com o certificado da RDP
   ("A conta informada não pertence ao documento relacionado ao seu cadastro"). Um 422 não
   identifica sozinho a causa.

---

## Por que usamos `/transactions` e não `/statements`

`/statements` limita a **50** movimentações por página; `/transactions` permite **750** e
usa cursor opaco (`_nextPage`) em vez de `_offset`. Para carga histórica mês a mês,
`/transactions` é a escolha certa — e é a que o worker já faz.

O preço é o alcance: `/transactions` é **só Santander**. Se um dia quisermos ler contas de
outros bancos via Open Finance, é `/statements` (com consentimento), com o teto de 50.

---

## O que a V2 provavelmente é — inferência, não fato

A própria documentação da v1, na seção de saldos, declara duas limitações e promete
uma evolução:

> "Nesta versão da API, não é disponibilizado a data e hora da última atualização dos
> dados retornados."

> "Está prevista a evolução desta API para incluir informações de **data e hora da última
> atualização dos dados** e **detalhamento de erros**, possibilitando maior transparência
> quanto à atualidade das informações retornadas. A disponibilização dessa funcionalidade
> será comunicada oportunamente."

Isto é o mais perto de uma declaração oficial sobre o conteúdo de uma próxima versão:
**timestamp de atualização** (os dados Open Finance podem ter até **5 minutos** de defasagem)
e **erro detalhado no lugar do 422 genérico**.

**Mas o Santander não chama isso de "V2" em lugar nenhum.** A ligação entre esse parágrafo
e o card "Saldo e Extrato V2" é suposição minha, não confirmação.

---

## Como cheguei a "não há documentação pública" (as verificações)

- `/api/documentation/balance-and-statement` → documentação completa, **toda v1**,
  "Documentação atualizada em 8 de abril de 2026".
- `/api/documentation/balance-and-statement-v2` → devolve a **casca vazia** da página de
  documentação. Testei um slug inventado (`zzz-nao-existe-teste`): devolve exatamente a
  mesma casca vazia. Ou seja, a rota aceita qualquer slug — a V2 **não** tem página.
- `/api/documentacao/api-saldo-e-extrato` (URL antiga, em português) → **404**. O portal
  migrou para slugs em inglês.
- **Biblioteca de APIs** pública: existe **um único** "Saldo e extrato" (categoria Contas +
  Open Finance). Outras APIs da lista trazem selo "Novo" ou "Em breve"; esta não traz nenhum.
- **Blog do portal**: nenhum post sobre Saldo e Extrato V2. Os mais recentes são
  "Transição para o CNPJ Alfanumérico" (01/06/2026) e avisos de certificado do Pix.
- **Busca na web**: nada para `bank_account_information/v2`. Os resultados em inglês são
  do Santander **UK/Espanha**, outro produto.

**O que não consegui verificar:** a tela de contratação, onde o card V2 aparece, exige
login no portal. A sessão não estava ativa neste navegador e eu não faço login por você.

---

## Ponto em aberto que esta pesquisa revelou (não é sobre v1 vs v2)

**Lemos apenas lançamentos efetivos.** O banco diz que a visão completa do extrato é
`efetivos + provisionados`. Provisionados são lançamentos ainda não liquidados.

Para conciliação em regime de **caixa** — que é a decisão registrada em
`Competencia_Caixa_Decisao_2026-08-22.md` — ler só os efetivos é o comportamento **correto**:
um lançamento provisionado ainda não é caixa. Não é um defeito.

Mas convém saber que existe, por dois motivos: (a) se um dia quisermos mostrar
"o que ainda vai cair", o endpoint está pronto e é a mesma forma de chamada; (b) se algum
saldo não fechar por diferença de datas, provisionados são a primeira hipótese a testar.

---

## Recomendação

1. **Não contratar V2 em nenhum app agora.** Contratar em uma unidade e não nas outras
   obrigaria o worker a ter dois caminhos de código — exatamente o problema que os
   certificados por conexão acabaram de resolver.
2. **Manter as três unidades em v1.** É a versão documentada, atual, sem aviso de fim.
3. Se quiser a resposta definitiva sobre a V2, os dois caminhos são: abrir o card
   "Saldo e Extrato V2" logado no portal e ler a descrição, ou perguntar ao
   **Suporte técnico** do portal (há seção própria na documentação).

