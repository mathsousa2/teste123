---
tipo: referencia
area: banco
---

# Santander — API Saldo e Extrato: especificação técnica (21/08/2026)

> **Origem:** leitura direta da documentação oficial no Portal do Desenvolvedor, navegando o
> Chrome do Gustavo em 21/08. Não é pesquisa em fonte de terceiro — é a documentação do banco,
> carimbada **"Documentação atualizada em 8 de abril de 2026"**.
>
> É o documento a partir do qual o cliente vai ser construído. O documento de decisão continua
> sendo `Integracao_Bancaria_Analise_2026-08-20.md`; **onde os dois discordarem, vale este.**
>
> URL: `developer.santander.com.br/api/user-guide/balance-and-statement`

---

## 1. O achado que destrava tudo

**O sandbox não exige empresa vinculada e não exige contrato.** O portal pergunta, em texto:

> *"Você deseja criar a aplicação em sandbox vinculado a uma de suas empresas?"* — **Sim / Não**

Respondendo **Não**, o assistente segue direto para a seleção de produtos, e **"Saldo e Extrato
(sandbox)"** está lá, entre os oito disponíveis. Nenhuma adesão, nenhum especialista, nenhuma
assinatura de representante legal.

**Mas o sandbox exige certificado.** O assistente tem três passos — *Produtos → **Certificado
Digital** → Dados da Aplicação* — e a documentação é explícita: nada de autoassinado, nem em
homologação.

**Conclusão operacional:** a única coisa que separa o desenvolvimento de começar hoje é **um
certificado A1 ICP-Brasil**. Não é o contrato, não é o gerente, não é o vínculo da empresa.

---

## 2. Autenticação — o fluxo exato

| | Sandbox | Produção |
|---|---|---|
| Host | `trust-sandbox.api.santander.com.br` | `trust-open.api.santander.com.br` |

**Passo 1 — mTLS na conexão.** O certificado (CRT + KEY, ou PFX + passphrase) é apresentado na
própria conexão TLS, contra o host acima. Não é header, é handshake.

**Passo 2 — token.**

```
POST https://trust-{sandbox|open}.api.santander.com.br/auth/oauth/v2/token
Content-Type: application/x-www-form-urlencoded

client_id=...&client_secret=...&grant_type=client_credentials
```

Retorna `access_token` (JWT).

**Passo 3 e 4 — as duas coisas em toda chamada:**

```
Authorization: Bearer <access_token>
X-Application-Key: <client_id>
```

O `X-Application-Key` é o header que passa despercebido — a documentação o coloca como passo
separado justamente porque falta com frequência.

**Vida do token: 15 minutos.** O JWT carrega o **fingerprint do certificado**, então token e
certificado são inseparáveis: quem tem o token sem a chave privada não consegue usar. `401` →
gerar outro.

### Consequência de arquitetura — precisa decidir antes de codar

O item aberto §6 do documento de decisão (*"onde roda a sincronização"*) **deixou de ser
hipotético**. mTLS com certificado de cliente exige controle do socket TLS. Supabase Edge
Functions rodam Deno, e `fetch` do Deno **não expõe certificado de cliente** no runtime
gerenciado. Ou seja: a sincronização provavelmente **não roda dentro do Lovable/Supabase** — vai
precisar de um worker fora, com o certificado montado.

Isso precisa ser resolvido **antes** de escrever o cliente, não depois. É a diferença entre uma
Edge Function e uma peça de infraestrutura nova.

---

## 3. Os endpoints

**API:** `Bank Account Information`, v1.0.0 · **Base:** `/bank_account_information/v1` ·
**Segurança:** OAuth 2.0 em todos.

### 3.1 Default Methods — detalhados, mas com teto de 10 itens

| Endpoint | Método |
|---|---|
| `/banks/{bank_id}/accounts` | GET — Consulta da Lista de Contas |
| `/banks/{bank_id}/balances`* | GET — Consulta de Saldos |
| `/banks/{bank_id}/statements` | GET — Consulta de Extrato |

<sub>*caminho de saldos inferido pelo padrão; os outros dois foram lidos na tela.</sub>

**`bank_id`** (path, inteiro, obrigatório): *"Código do Banco 0033 para Santander ou o CNPJ do
Banco Desejado"*.

> **Isto é grande e não estava previsto:** a API alcança **contas em outros bancos**, desde que
> compartilhadas via Open Finance e vinculadas ao CNPJ da consulta. A página do produto confirma:
> *"Consulta de todas as contas Santander e demais instituições com o compartilhamento habilitado
> via Open Finance, vinculadas ao CNPJ da consulta."*
>
> Isso **enfraquece o argumento do agregador** (§1B do documento de decisão) exatamente no cenário
> que o mantinha vivo: contas espalhadas em bancos diferentes. Se o compartilhamento Open Finance
> estiver ligado, o Santander vira a porta única — sem os R$ 2.500/mês do Pluggy.

**Query de `/statements`** — todos obrigatórios: `accountId`, `accountNumber` (número + dígito,
ex. `000000025002`), `branchCode` (ex. `0001`), `initialDate` e `finalDate` (**`yyyy-MM-dd`**,
exatamente 10 caracteres).

**Resposta:** `_pageable._moreElements` (booleano) e `_content` — **`>= 0 items`, `<= 10 items`**.

**Dez.** E **não existe parâmetro de página** nesse endpoint. É o mesmo formato de armadilha do
teto de 50 da EVO, só que pior: dez linhas por chamada, sem cursor visível. **Este endpoint não
serve para importar um mês.** Serve para inspeção pontual.

Campos por lançamento: `transactionId`, `completedAuthorisedPaymentType`, `creditDebitType`,
`transactionName`, `type` (ex. `PIX`), `amount`, `transactionCurrency`, `transactionDate`,
e a **contraparte**: `partieCnpjCpf`, `partiePersonType`, `partieCompeCode`, `partieBranchCode`,
`partieNumber`, `partieCheckDigit`.

### 3.2 Big Volumes — é este que vamos usar

| Endpoint | O que traz |
|---|---|
| `GET /transactions/{transactionId}` | lançamentos **efetivos** |
| `GET /provisioneds/{provisionedId}` | lançamentos **provisionados** |

**Cuidado com o nome.** `transactionId` **não é o id de uma transação**. A documentação define:
*"Agency and account with dot in the middle"*, exemplo **`7685.0001309453`** — é
**agência.conta**. Nomear assim é um convite ao erro; fica registrado para ninguém tentar passar
um id de lançamento aí.

**Query, todos obrigatórios:** `initialDate`, `finalDate`, **`limit`** (*"Itens per page"*, até
**750**) e **`_nextPage`** (*"current page"*).

**Resposta:**

```json
{
  "_content": [
    {
      "creditDebitType": "DEBITO",
      "transactionName": "RESGATE CONTAMAX AUTOMATICO",
      "historicComplement": "",
      "amount": 153759.81,
      "transactionDate": "12/07/2024",
      "documentNumber": "000000"
    }
  ],
  "_pageable": { "totalRecords": 1, "paging": "00c7001000000000c3…" }
}
```

**Paginação é cursor opaco:** `_pageable.paging` é um hash longo que volta na chamada seguinte
como `_nextPage`. Não é offset, não é número de página — não dá para pular nem para paralelizar.
É sequencial, e a chave de retomada precisa ser **persistida** se a varredura for interrompida
(o mesmo problema que a varredura da EVO resolveu com estado `parcial`).

**`_nextPage` é marcado obrigatório inclusive na primeira chamada.** O que se manda na primeira
— string vazia, `"1"`, ou omitir e aceitar o erro — **a documentação não diz**. É a primeira
coisa a descobrir no sandbox.

---

## 4. Três armadilhas, achadas na leitura

**1. O formato de data muda entre os dois endpoints.**
`/statements` devolve `transactionDate: "2022-08-12"` (ISO). Big Volumes devolve
`transactionDate: "12/07/2024"` (dd/MM/yyyy). Os *parâmetros* de ambos são ISO.

`12/07/2024` pode ser 12 de julho ou 7 de dezembro dependendo de quem lê. Um parser que assuma
errado erra **em silêncio** e joga lançamento no mês errado — que, num módulo cujo DRE é
indexado por `ano*12+mes` com mês 0-indexed, é exatamente o tipo de erro que já mordeu antes.
**Confirmar no sandbox com uma data > dia 12, que desambigua sozinha.**

**2. Big Volumes não tem `transactionId`.**
O endpoint detalhado tem id por lançamento; o de volume **não**. Só
`creditDebitType · transactionName · historicComplement · amount · transactionDate ·
documentNumber`.

A decisão nº 2 do modelo de dados já previa isso — *"deduplicação por `id_externo` quando
existe, `hash_dedupe` determinístico quando não"* — e agora está confirmado que **o caminho
principal cai no `hash_dedupe`**. Ele passa a ser o mecanismo central, não o plano B. Precisa ser
bom: dois débitos idênticos no mesmo dia (aluguel de duas salas, duas parcelas iguais) são
lançamentos diferentes e não podem colapsar em um.

**3. Big Volumes não traz contraparte.**
Nada de `partieCnpjCpf`. O troco pelo volume é a identificação de quem pagou/recebeu. Para
**confirmação de amortização** isso basta (valor + data + conta do titular). Para **conciliação
automática de receita**, não — ali a contraparte é o que casa a linha.

Desenho provável: **Big Volumes como fonte da varredura**, `/statements` como **consulta pontual
de enriquecimento** quando uma linha precisar de contraparte. Duas rotas, um propósito cada.

---

## 5. Certificado — a regra oficial (corrige a pesquisa de ontem)

Direto da página *Certificado digital* do banco, e reconfirmada em 21/08 no modal
*"Regras para envio de certificado digital"* do próprio assistente de criação de aplicação
(`developer.santander.com.br/logged/create-app`):

| Requisito | Valor |
|---|---|
| Tipo | **A1 (ICP-Brasil)** — SSL não é aceito, autoassinado não é aceito |
| Emissão | **e-CNPJ. Certificado emitido via CPF NÃO é aceito** |
| Formato de envio | **.PEM, .CER ou .CRT**, exportado a partir do PFX |
| O que enviar | **apenas a chave pública** — *"O cliente não deve enviar o arquivo PFX e nem o arquivo da chave PRIVADA para o Santander"* |
| Cadeia | completa: **root + intermediário + folha** |
| Tamanho | 2048 bits |
| Validade mínima | **30 dias** |
| Key Usage | *Digital signature* ou *Key agreement* |
| Enhanced Key Usage | *TLS Web Client Authentication* (`1.3.6.1.5.5.7.3.2`) |
| Ambientes | *"Recomendamos a utilização de certificados **distintos** para produção e homologação (Sandbox)"* |

**Duas correções ao que estava escrito antes:**

- §11.5 do documento de decisão dizia validade mínima de **90 dias** (fonte de terceiro). A
  oficial diz **30**. Vale 30.
- A regra **"não aceitamos certificados emitidos via CPF"** não constava em nenhuma versão
  anterior deste documento. Ela é eliminatória: um A1 e-CPF, mesmo válido e dentro de todos os
  outros requisitos, é recusado. Conferir antes de qualquer outra coisa, com
  `openssl x509 -in folha.pem -noout -subject` — o `CN` de e-CNPJ traz `EMPRESA:CNPJ`.

**O que isso significa na prática:** o A1 e-CNPJ que a contabilidade usa para nota fiscal atende
os requisitos. O que precisa ser feito é **extrair a chave pública do PFX** e enviar só ela. A
chave privada e a senha ficam com a gente — são usadas no mTLS, do nosso lado, e **vão para o
Vault, nunca para uma tabela** (regra §10 do documento de decisão), nunca para o chat e nunca
para o repositório.

### Extração da chave pública (roda na máquina do Gustavo, senha digitada no prompt)

```bash
openssl pkcs12 -in certificado.pfx -info -nokeys            # confere o que veio dentro
openssl pkcs12 -in certificado.pfx -clcerts -nokeys -out folha.pem
openssl pkcs12 -in certificado.pfx -cacerts -nokeys -out cadeia.pem
cat folha.pem cadeia.pem > santander_publica.pem            # é este que sobe no portal
```

`-legacy` pode ser necessário nos três primeiros comandos em OpenSSL 3. Se o portal recusar a
cadeia, inverter a ordem (`cat cadeia.pem folha.pem`) — o banco lista root → intermediário →
folha.

**Estado em 21/08:** certificado recebido, com senha. Ainda não conferido contra a regra do
e-CNPJ nem enviado ao portal.

---

## 6. O que fazer agora, na ordem

| # | Passo | Depende de | Quem |
|---|---|---|---|
| 1 | Conseguir o **A1 ICP-Brasil e-CNPJ** (o da NF serve) e extrair a chave pública | contabilidade | Gustavo |
| 2 | Criar **aplicação em sandbox** respondendo **"Não"** ao vínculo de empresa, produto *Saldo e Extrato (sandbox)* | passo 1 | Gustavo (Usuário Master) |
| 3 | `client_id` / `client_secret` / certificado → **Vault do Lovable**, pela mão do Gustavo | passo 2 | Gustavo |
| 4 | Decidir **onde roda a sincronização** — Edge Function não faz mTLS | — | eu, com o Gustavo |
| 5 | Construir e testar o cliente contra o sandbox | 3 e 4 | eu |
| 6 | Em paralelo desde já: **"Contratar um especialista"** para Saldo e Extrato em produção, ×3 CNPJs | nada | Gustavo |

O passo 6 é o mais lento (contrato + assinatura de representante legal + análise do banco) e o
único que não depende de nada — por isso começa junto, não depois.

### As três perguntas para o especialista

1. **V1 ou V2?** O portal oferece *Saldo e Extrato* e *Saldo e Extrato V2*. A documentação que
   este documento descreve é a v1.0.0. Construir contra a versão que será descontinuada é
   retrabalho garantido.
2. **Tarifa.** Não há selo *Sem custo* nos cards de Saldo e Extrato, ao contrário dos três de
   autoatendimento. Cobra por chamada? Entra em pacote de cash?
3. **Um contrato ou três?** Aricanduva, Rio das Pedras e X4 — dá para fazer numa solicitação só
   ou é um processo por CNPJ?

---

## 7. Ainda aberto

- **De qual CNPJ é o certificado recebido** — define quais contas a API enxerga.
- **`_nextPage` na primeira chamada** — o que se manda. Sandbox responde.
- **Formato real de `transactionDate`** no Big Volumes. Sandbox responde.
- **Rate limit / quota.** A documentação lida não menciona. O `429` está na lista de erros, então
  existe limite; o número, não.
- **Caminho exato de `Consulta de Saldos`** — inferido, não lido.
- **`limit` existe no `provisioneds`?** O painel de parâmetros mostrou só `_nextPage`,
  `initialDate` e `finalDate`.
- **Panificação Rosa** — confirmado em 21/08 que **não está** em *Minhas empresas*: a lista tem
  exatamente três itens, uma página só. São 53,7% da dívida fora do alcance.

---

*Lido em 21/08/2026 no Portal do Desenvolvedor Santander, documentação carimbada 08/04/2026.
Regras do certificado reconfirmadas no assistente de criação de aplicação em 21/08.
Complementa `Integracao_Bancaria_Analise_2026-08-20.md`, cujas §11.5 (validade do certificado) e
§11.7 (sandbox exige empresa?) este documento corrige.*

