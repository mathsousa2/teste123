---
tipo: referencia
area: banco
---

# Santander — produção medida com dado real (21/08/2026, 22h19)

> **Este é o documento que vale.** Ele corrige, com medição em produção, quase tudo
> que as seis rodadas de sandbox concluíram. O sandbox mentiu em dois pontos
> decisivos, e um deles é exatamente o que eu mais temia.
>
> Fonte: sonda em Node, host `trust-open.api.santander.com.br`, certificado A1
> e-CNPJ da ACADEMIA RIO DAS PEDRAS, conta `0001.000130349218` (a de débito do CDC
> Life Fitness). Somente leitura, nada gravado.

---

## 1. Funciona. Com dinheiro de verdade.

| | |
|---|---|
| Handshake mTLS com o A1 e-CNPJ | **✅** |
| Token OAuth em produção | **✅** |
| `GET /banks/{cnpj}/statements/{id}` | **✅ 200, 269 lançamentos** |
| `GET /transactions/{id}` — **Big Volumes** | **✅ 200, com `documentNumber`** |
| `GET /provisioneds/{id}` | **✅ 200** (`totalRecords: 0` — sem provisionados hoje) |
| `GET /banks/{cnpj}/accounts` | ❌ **422** |

Amostra real do extrato (liquidações de cartão da academia):

```
21/08/2026  CREDITO   174.04     PAGAMENTO CARTAO DE CREDITO   GETNET-ELO
21/08/2026  CREDITO   3986.38    PAGAMENTO CARTAO DE CREDITO   GETNET-MASTER
21/08/2026  CREDITO   2768.28    PAGAMENTO CARTAO DE CREDITO   GETNET-VISA
21/08/2026  CREDITO   247.15     PAGAMENTO CARTAO DE DEBITO    GETNET-MAESTRO
21/08/2026  CREDITO   205.89     PAGAMENTO CARTAO DE DEBITO    GETNET-ELO DEBITO
21/08/2026  DEBITO    1.70       TARIFA AVULSA ENVIO PIX
20/08/2026  DEBITO    131500.57  APLICACAO CONTAMAX
20/08/2026  CREDITO   40.00      PIX RECEBIDO
```

---

## 2. As duas mentiras do sandbox

### (a) A DATA. É `dd/MM/yyyy`, não ISO.

O sandbox devolvia `"2022-08-12"` e eu registrei, com veredicto e tudo:
*"ISO (yyyy-MM-dd). Não há ambiguidade de dia/mês aqui."* Era **fixture escrita à
mão**, não o serializador real.

Produção devolve **`"21/08/2026"`**. O dia 21 passa de 12, então desambigua sozinho.

**Este é exatamente o erro que eu tinha nomeado como o pior possível** — o que joga
lançamento no mês errado *em silêncio*, num módulo cujo DRE é indexado por
`ano*12+mes`. Se o worker tivesse nascido do sandbox, teria nascido quebrado.

### (b) O BIG VOLUMES EXISTE. É V1, não V2.

`/transactions/{id}` responde **200 em produção**. A noite inteira concluiu, por
quatro linhas de evidência independentes, que ele pertencia à "Saldo e Extrato V2"
— API Exclusiva não contratada. **Errado.** Ele é V1 e simplesmente não está
implantado no sandbox.

As quatro evidências eram todas verdadeiras e todas irrelevantes: a biblioteca
lista um produto só, os produtos adicionáveis não têm extrato, as treze grafias
davam 404 **no sandbox**, e a V2 existe em APIs Exclusivas. Nada disso era prova
sobre produção. **Prova sobre produção só se faz em produção.**

E ele traz um campo que o `/statements` não tem: **`documentNumber`**.

---

## 3. Especificação real, para o worker

**Rotas (produção).** Todas exigem o prefixo correto; a forma errada dá **401**, não
404 — sinal de gateway, não de rota inexistente.

```
GET /bank_account_information/v1/banks/90400888000142/statements/{ag.conta}
      ?initialDate&finalDate&_limit(<=50)&_offset          → paginado, sem documentNumber
GET /bank_account_information/v1/transactions/{ag.conta}    ← SEM prefixo /banks/
      ?initialDate&finalDate&_limit(<=750)                  → com documentNumber
GET /bank_account_information/v1/provisioneds/{ag.conta}    ← idem
```

**Atenção à assimetria:** `/statements` **exige** `/banks/{cnpj}/`; `/transactions`
e `/provisioneds` **não podem ter** (`/banks/{cnpj}/transactions/...` → 404). São
famílias diferentes de rota no mesmo produto.

**Campos.**

| Campo | Observação |
|---|---|
| `transactionDate` | **`dd/MM/yyyy`** — converter sempre, nunca passar direto |
| `amount` | string, **SEM sinal** (`"1.70"` para DEBITO) |
| `creditDebitType` | `CREDITO` / `DEBITO` — **é ELE que dá o sinal** |
| `transactionName` | natureza (`PAGAMENTO CARTAO DE CREDITO`, `TARIFA AVULSA ENVIO PIX`) |
| `historicComplement` | detalhe (`GETNET-ELO`, `GETNET-MASTER`) |
| `documentNumber` | **só no `/transactions`**; repete dentro do mesmo lote |

**CORREÇÃO CRÍTICA sobre o sinal.** O sandbox devolvia `"-0.1"` para DEBITO e eu
registrei *"já vem com sinal — não aplicar duas vezes"*. **Em produção vem sem
sinal:** `TARIFA AVULSA ENVIO PIX` é DEBITO com `amount: "1.70"`, positivo. O sinal
**tem que sair do `creditDebitType`**. Seguir a anotação do sandbox faria toda
despesa entrar como receita.

**Paginação.** `_pageable` traz `totalPages` e `totalRecords` **como string**. Na
janela de 01–21/08: `{"totalPages":"6","totalRecords":"269"}` — 269 lançamentos em
21 dias, ~6 páginas de 50. Não há cursor no `/statements`; é offset puro.

**O sandbox não valida, produção valida.** Os cinco controles negativos que no
sandbox devolviam 200 idêntico, em produção são recusados: id inexistente → 422
"Erro de validação"; id inválido → 422; CNPJ de banco falso → 422; janela de 2019 →
200 com `totalRecords: 0`. **Produção é uma fonte de verdade; o sandbox não era.**

---

## 4. O que ficou aberto

**`/accounts` dá 422** com `_field: "Conta Corrente"` e mensagem genérica, mesmo com
`_offset=1` e `_offset=0`. Não bloqueia nada — a conta veio do cadastro do M4 e
funcionou — mas impede descobrir automaticamente as contas de cada CNPJ. É a
primeira pergunta para o suporte.

**Rate limit** não medido (rodada com `--limite` gasta ~45 chamadas em produção,
com tarifa desconhecida).

**Tarifa** desconhecida. Nem Saldo e Extrato nem a V2 têm selo *Sem custo*.

**A V2 continua sendo dúvida legítima** — só não é mais pré-requisito. Vale perguntar
o que ela acrescenta, já que a V1 em produção entrega o que precisamos.

**Não foi visto o débito do CDC Life Fitness (R$ 4.393,18, vencido 09/08)** — a
amostra impressa só mostrou 8 dos 269 lançamentos. Conferir na próxima rodada: é a
validação cruzada que confirma a baixa por vencimento construída hoje.

---

## 5. O que isso destrava

O bloqueio comercial **evaporou**. Não precisa de contrato, assinatura de
representante legal, análise do banco nem da V2. **Criar a aplicação em produção já
trouxe o produto associado, e ele funciona.**

Ordem revisada:

1. **F7** — `evo_credentials.secret_key` sair do texto puro. Continua sendo o portão
   declarado antes de qualquer credencial bancária entrar. **Agora é urgente de
   verdade**: existe credencial de produção de banco esperando lugar seguro.
2. **Tabelas `banco_*`** — modeláveis com a resposta real na mão.
3. **Cliente do worker** sobre `/transactions` (750 por página, com
   `documentNumber`), usando `/statements` como enriquecimento.

---

## 6. A lição, agora completa

Sete conclusões confiantes e erradas em um dia. As três primeiras eram erro de
procedência (anotação em vez de fonte). A quarta foi declarar vitória sem controle
negativo. A quinta, medir com sessão expirada. A sexta e a sétima — Big Volumes e
formato de data — foram **generalizar do sandbox para produção**.

O Gustavo segurou todas as vezes. As frases que mudaram o resultado foram dele:
*"vai que você errou novamente"*, *"um banco do tamanho do Santander não cometeria
um erro desse"*, e *"vamos testar"*.

**Regras que ficam:**
- 200 não é prova; prova é o falso ser recusado.
- Medição durante anomalia não é medição.
- Antes de sondar uma API, procurar a collection/spec oficial.
- **Sandbox não é evidência sobre produção.** Nem de rota, nem de formato, nem de
  sinal. É ambiente de forma, não de verdade.

---

*21/08/2026, 22h19. Prevalece sobre `Santander_Sonda_Resultado_2026-08-21.md` e
`Santander_API_Especificacao_Tecnica_2026-08-21.md` em tudo que discordarem.*

