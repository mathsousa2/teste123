---
tipo: referencia
area: infra
---

# Integração bancária — modelo de dados aplicado (21/08/2026, noite)

> O desenho é o de `Integracao_Bancaria_Analise_2026-08-20.md`, §7. Este documento
> registra o que foi **efetivamente aplicado no banco**, e as correções que a medição
> em produção de 21/08 impôs ao desenho original.
>
> **Aviso de método:** as migrations foram aplicadas por SQL direto, não por arquivo
> versionado no Lovable. Está documentado aqui, mas é dívida — o repositório não tem
> o DDL.

---

## 1. O que existe agora

```
entidades_juridicas ──< banco_conexoes ──< banco_contas ──< banco_transacoes
        │                                                          │
        └──< financiamentos.titular_entidade_id                     │
                                                                    └──< banco_conciliacoes ──> DRE
banco_sync_execucoes
```

Seis tabelas, todas com **RLS ligada e política de SELECT só para admin**. Confirmado:
`is_approved()` não basta — sócio-investidor aprovado não lê extrato.

**Populado no backfill:**

| | |
|---|---|
| `entidades_juridicas` | 3 — Rio das Pedras, Aricanduva, X4 (CNPJs do portal do banco) |
| `financiamentos.titular_entidade_id` | **6 de 8** contratos ligados |
| `banco_conexoes` | 1 — Santander produção, certificado válido até 21/11/2026 |
| `banco_contas` | 1 — agência 0001, conta 130349218 (a que a sonda provou hoje) |

**Panificação Rosa continua fora** — CNPJ desconhecido, não está em "Minhas empresas"
do portal. São os dois FGI, 53,7% da dívida.

---

## 2. As correções que a produção impôs ao desenho

O desenho de 20/08 previa o `hash_dedupe` como plano B, para quando não houvesse
`id_externo`. **A medição mostrou que ele é o caminho principal, não a exceção** — e
que era insuficiente como estava.

**(a) `valor` guarda o sinal; a API não.** Medido: `amount` vem string **sem sinal**
(`"1.70"` para um DÉBITO de tarifa). Quem dá o sinal é `creditDebitType`. O sandbox
devolvia `"-0.1"` com sinal — era fixture, e seguir aquilo faria toda despesa entrar
como receita. Está escrito no `COMMENT ON COLUMN`.

**(b) `data_lancamento` vem de `dd/MM/yyyy`.** O sandbox devolvia ISO. Produção devolve
`"21/08/2026"`. Converter sempre. Está no `COMMENT ON COLUMN`.

**(c) `documento` (`documentNumber`) não serve como chave.** Só existe no
`/transactions` e **repete dentro do mesmo lote** — as cinco liquidações GETNET de
21/08 vieram todas com `771882`.

**(d) `ocorrencia` — a coluna que o desenho original não tinha.** Sem ela, dois
lançamentos legitimamente idênticos no mesmo dia (dois aluguéis iguais, duas parcelas
iguais) colapsariam num só. Ela numera as linhas idênticas por posição dentro do lote.

---

## 3. A deduplicação, e por que ela é idempotente

`banco_hash_dedupe(data, credito_debito, valor, historico, complemento, documento, ocorrencia)`
→ md5 determinista. Índice único em `(conta_id, hash_dedupe)`.

`banco_ingerir(conta_id, origem, linhas_jsonb)` faz a conversão, aplica o sinal,
atribui a `ocorrencia` por `row_number()` dentro do grupo de linhas idênticas, e insere
com `ON CONFLICT DO NOTHING`.

**Por que reimportar não duplica:** linhas idênticas recebem 1..n independentemente da
ordem em que o banco as devolver — o conjunto de hashes é o mesmo. Se depois aparecer
uma linha idêntica a mais, ela vira `n+1` e é corretamente reconhecida como nova.

**Testado com os lançamentos reais lidos hoje**, mais um par de aluguéis idênticos
de propósito:

```
1a rodada: 6 linhas inseridas   (esperado 6)
2a rodada: 0 linhas inseridas   (esperado 0)
total: 6
```

E os dois aluguéis sobreviveram separados, com `ocorrencia` 1 e 2 — que é exatamente o
caso que uma deduplicação ingênua teria perdido. A massa de teste foi apagada depois;
a tabela está vazia.

---

## 4. As regras que o DDL carrega

Todas escritas em `COMMENT`, no banco, para sobreviverem a esta conversa:

1. **`banco_transacoes` é imutável.** Correção cria linha nova e marca a velha em
   `substituida_por`.
2. **`banco_transacoes` NUNCA alimenta o DRE.** Só `banco_conciliacoes`. Transação sem
   conciliação é caixa e mais nada.
3. **`competencia_mes` é 0-indexado** — janeiro = 0. Igual ao resto do Finance. O
   comentário na coluna grita isso.
4. **Classificação automática é sugestão**, com `automatica` e `confianca`; precisa de
   confirmação humana.
5. **Nenhum segredo nas tabelas.** `banco_conexoes` guarda só `*_secret_id` apontando
   para `vault.secrets` — o mesmo padrão do F7, fechado hoje.
6. **`certificado_valido_ate` e `ultima_sync_em`** existem para virar alerta na tela.
   Caixa velho sem aviso é pior que caixa nenhum.
7. **`banco_sync_execucoes.status` tem `parcial`** — varredura interrompida é o caso
   normal, não a exceção. Lição do EVO.

A guarda de admin das funções foi confirmada por acidente: chamar `banco_ingerir` pelo
console SQL (sem `auth.uid()`) devolveu `forbidden`.

---

## 5. Falta

- **Cliente do worker** — o HTTP contra `/transactions`, paginando e chamando
  `banco_ingerir`. É o próximo item.
- **`banco_regras`** (classificação sugerida) — desenhada em 20/08, não aplicada. Só
  faz sentido quando houver volume para aprender.
- **Tela de conciliação** e **confirmação de amortização** — dependem do worker.
- **DDL versionado no repositório** — a dívida de método citada no topo.
- **Panificação Rosa** — sem CNPJ, sem entidade, sem conexão.
- **Contas de Aricanduva e X4** — precisam dos certificados delas.

---

*21/08/2026. Complementa `Integracao_Bancaria_Analise_2026-08-20.md` §7 e
`Santander_Producao_Medido_2026-08-21.md`.*

