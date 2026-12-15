---
tipo: referencia
area: banco
---

# Santander — resultado da sonda e das collections oficiais (21/08/2026)

> Sonda em Node rodou na máquina do Gustavo com o certificado A1 e-CNPJ da Academia Rio das
> Pedras, contra `trust-sandbox.api.santander.com.br`. Seis rodadas. No fim, as **collections
> Postman oficiais do banco** foram baixadas e conferidas — e são a fonte primária que fecha
> tudo.
>
> **Reescrito cinco vezes.** As versões anteriores erraram assim: culpar o banco (erro meu de
> procedência), declarar endpoints confirmados sem controle negativo, e medir com sessão
> expirada. Esta é a fechada, com fonte primária na mão.

---

## 1. A fonte primária: as duas collections oficiais

Baixadas de *Documentação → Documentos úteis* (página pública, sem login):
`collection_contas_sand.json` (4,9 KB) e `collection_contas_prod.json` (5,5 KB).

**As duas têm exatamente as MESMAS TRÊS requisições:**

| # | Nome | Caminho |
|---|---|---|
| 1 | Lista Contas | `/bank_account_information/v1/banks/90400888000142/accounts?_offset=1&_limit=50` |
| 2 | Saldo | `/bank_account_information/v1/banks/90400888000142/balances/{AGENCIA.CONTA}` |
| 3 | Extrato | `/bank_account_information/v1/banks/90400888000142/statements/{AGENCIA.CONTA}?_offset=1&_limit=50&initialDate&finalDate` |

Sandbox: host `trust-sandbox`, conta-exemplo `0000.000011112222`.
Produção: host `trust-open`, placeholder literal `AGENCIA.CONTA`.

**Não existe `/transactions` nem `/provisioneds` em NENHUMA das duas.** A collection de
produção — escrita pelo banco, para o ambiente real — tem os mesmos três endpoints do
sandbox. Isso mata a hipótese "o Big Volumes existe só em produção".

**Conclusão, agora por fonte primária:** os endpoints de grande volume documentados na
página técnica **não pertencem ao produto Saldo e Extrato** que temos. Pertencem à
**"Saldo e Extrato V2"** — API Exclusiva, contratável em *Contratação de APIs → Contratar
um especialista*.

---

## 2. O que as collections corrigiram além disso

**`_offset` começa em 1, não em 0.** Os três exemplos usam `_offset=1`. Eu tinha usado 0 na
sonda (funcionou no sandbox enlatado, mas ele aceita qualquer coisa). **O worker tem que
paginar a partir de 1** — se começar em 0 pode pular ou repetir a primeira página.

**`accounts` também pagina.** `_offset` e `_limit` valem para a listagem de contas, o que a
documentação em texto não dizia. Com quatro CNPJs e contas em outros bancos via Open
Finance, isso importa.

**O `bank_id` fixo é o CNPJ do Santander** (`90400888000142`) mesmo para consultar contas de
outras instituições — não se troca o `bank_id` pelo CNPJ do outro banco.

---

## 3. As quatro correções ao documento da manhã — todas confirmadas pela collection

**(a)** `bank_id` é o **CNPJ do banco**, não o COMPE `0033`. *(A listagem de contas tolera
0033 no sandbox — foi essa tolerância que me deu falsa confiança e custou três rodadas.)*
**(b)** O identificador da conta vai **no caminho**, não na query.
**(c)** `/statements` pagina com `_limit` (máx. 50) + `_offset`; `/transactions` (V2) usaria
`_limit` até 750 + `_nextPage`.
**(d)** `_nextPage` não é obrigatório.

E o erro de digitação **da documentação do banco**: `banks/banks/{bank_id}` aparece nas
páginas de saldo e extrato, dá 404, e a collection oficial confirma — é um `banks` só.

---

## 4. O que a sonda mediu (e o que não vale)

**Funciona:** mTLS com o A1 e-CNPJ, token OAuth, `Bearer` + `X-Application-Key`, e as três
rotas acima.

**Big Volumes:** 404 em **treze grafias** — plural, singular, com e sem `bank_id`, com e sem
query — enquanto os controles respondiam 200.

**O sandbox é ENLATADO.** Cinco controles negativos, todos 200 com resposta idêntica à real:
id inexistente, id `LIXO`, CNPJ de banco `00000000000000`, `_offset=5000`, janela de 2019.
Portanto **não está provado** pelo sandbox: formato de identificador, comportamento de
paginação, formato de data em produção, rate limit. *(A collection oficial resolve o formato
do identificador e da paginação por outro caminho — ela é a especificação do banco.)*

O que sobrevive do sandbox: 200 no que ele conhece, 404 no que não conhece. Os 404 são
informação de rota.

---

## 5. O pedido ao banco

**Contratação de APIs → Contratar um especialista**, no portal, logado. Fluxo de 4 etapas:
Empresas (plural — um pedido cobre as três) → Produtos → Assinatura dos representantes →
Liberação.

Pedir: **Saldo e Extrato (produção)** para as três empresas, e **Saldo e Extrato V2**.
Perguntar ao especialista:

1. A V2 é o que serve `/transactions` e `/provisioneds`? Substitui ou complementa a V1?
2. **Tarifa** — nem Saldo e Extrato nem a V2 têm o selo *Sem custo* que os três de
   autosserviço têm.
3. Existe massa de teste no sandbox que reaja aos parâmetros? Hoje ele devolve fixo.

Canal alternativo indicado pelo próprio portal, no aviso de APIs Exclusivas: **o gerente de
conta**.

---

## 6. O worker não está bloqueado

`/statements` entrega o extrato com 50 por página e offset — suficiente para conta de
academia. A V2 é economia de chamadas, não pré-requisito; migrar depois troca endpoint, não
arquitetura.

O cliente tem que assumir:

- **`_offset` começa em 1** (collection oficial).
- **`amount` é string e já vem com sinal** (`"-0.1"` para DEBITO), e há `creditDebitType` —
  não aplicar o sinal duas vezes.
- **Não há id de lançamento** → deduplicação por `hash_dedupe`. Pista: o sufixo de
  `historicComplement` (`"-D-000001"`) parece sequencial. Confirmar em produção.
- **Rate limit desconhecido** → nascer conservador, tratando `429`.

**A primeira execução em produção é um teste, não uma importação:** janela de um dia, tudo
impresso, nada gravado, conferido à mão. A sonda já tem modo `--producao` para isso.

---

## 7. A lição de método

O Gustavo disse, quando eu já tinha concluído três vezes: *"eu acho que um banco do tamanho
do Santander não cometeria um erro desse, então procure e tente de novo quantas vezes for
necessário."* Estava certo — **o erro era meu em todas as vezes**, e a fonte que provava
isso estava a dois cliques, num menu chamado "Documentos úteis" que eu nunca abri.

A documentação do banco tem, sim, um erro de digitação (`banks/banks`). Mas a especificação
executável — a collection — está correta e completa. Eu passei a noite reconstruindo por
tentativa e erro o que estava escrito num arquivo de 5 KB.

**Regras que ficam:**
- 200 não é prova; prova é o falso ser recusado.
- Medição feita durante anomalia (sessão expirada) não é medição.
- **Antes de sondar uma API, procurar a collection/spec oficial.** Fonte executável ganha de
  documentação lida a olho, que ganha da minha anotação.

---

*21/08/2026. Substitui as quatro versões anteriores. As correções do §3 prevalecem sobre
`Santander_API_Especificacao_Tecnica_2026-08-21.md`. Collections em
`~/Downloads/collection_contas_sand.json` e `collection_contas_prod.json`.*

