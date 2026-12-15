---
data: 2026-09-05 02:55 UTC
titulo: 127 de 128 — e o contrato de 86 MB que o teto de gasto barra
estado: EXECUTADO pelo Gustavo · 127 arquivos conferidos byte a byte · 1 bloqueado, causa medida
---

O Gustavo rodou o script. **127 dos 128 subiram**, e os que subiram estão certos byte a byte.

| bucket | arquivos | bytes em São Paulo | bytes na cópia local |
|---|---|---|---|
| `care-photos` | **123** | **61.036.550** | 61.036.550 ✅ |
| `legal-contratos` | 4 de 5 | 61.490.836 | 151.783.899 |

⭐ **A conta fecha:** 61.490.836 + 90.293.063 (o que faltou) = 151.783.899, exatamente o total
local. Nada se perdeu no meio; falta exatamente um arquivo.

## O que barrou, e o que NÃO barrou

```
FALHOU legal-contratos/72e1ec95-…/2-Contrato-Locacao-RDP.pdf -> HTTP 400
{"statusCode":"413","error":"Payload too large",
 "message":"The object exceeded the maximum allowed size","code":"EntityTooLarge"}
```

⚠️ **Não é o bucket.** O `legal-contratos` em São Paulo aceita **104.857.600** bytes (100 MB) — o
arquivo tem 90.293.063 e caberia. O que barra é o **`Global file size limit` do projeto: 50 MB**,
em Storage → Files → Settings. E o painel diz por quê:

> *«Reduced max upload file size limit due to spend cap — Disable your spend cap to allow file
> uploads of up to 500 GB.»*

A documentação confirma: Free = 50 MB, **Pro = até 500 GB**. A organização é Pro — é o **teto de
gasto ligado** que segura o projeto no limite de Free.

## 🔴 Recomprimir o PDF está fora de questão, e a razão está no banco

`public.legal_documentos` tem coluna **`bytes`** e coluna **`sha256`**. A linha desse contrato
registra:

```
bytes  90293063
sha256 95314f0d2b743f5b137a67f90bbc797d9517493e6abb71e229993783be289d89
paginas 18   ocr_status ok
```

E o `shasum -a 256` da cópia local **bate exatamente** com esse valor. Ou seja: a cópia local é a
boa, e **qualquer recompressão quebraria o sha256 que o próprio banco guarda** — que é o que dá
cadeia de custódia ao documento. O arquivo tem de subir idêntico, ou não sobe.

⭐ **De quebra, a conferência provou os quatro que subiram:** os cinco documentos têm `bytes` e
`sha256` no banco, e o `left join` com `storage.objects` mostra `arquivo_presente = true` em quatro
e `false` só nesse.

## A escolha, que é do Gustavo e é de cobrança

Para subir esse arquivo é preciso **desligar o teto de gasto** e então subir o
`Global file size limit` acima de 86 MB. Desligar o teto significa que uso acima da cota do plano
passa a ser cobrado em vez de barrado. Na prática o M4 tem **213 MB de storage** contra os 100 GB
inclusos no Pro — a exposição real é pequena —, mas é uma mudança em como ele pode ser cobrado, e
**não foi tocada**.

⚠️ **E tem consequência de produto, não só desta migração:** se o teto voltar a ligar, o limite cai
para 50 MB de novo, e **contrato novo acima de 50 MB deixa de poder ser enviado pela tela**. O
Lovable Cloud aceitou este de 86 MB. É uma capacidade que se perde na mudança, e é preciso decidir
de propósito, não descobrir com um advogado do outro lado.

## Ferramenta deixada pronta

`~/Downloads/Contratos/backup-supabase/subir-o-que-falta.sh` — sobe **só** esse arquivo, mostra
tamanho e sha256 antes, pede a chave com `stty -echo`. Sintaxe conferida, não executado.

## Pendências

- ⏳ Decidir o teto de gasto e subir o contrato que falta.
- ⏳ Os 6 segredos do Vault (3 por nome, 3 pelo `update … set secret_id = vault.create_secret(…)`).
- ⏳ `alter role worker_banco with login password '…';`
- ⏳ `fly secrets set` nos dois workers.
- ⏳ O corte: seis linhas do `.env` e uma do `supabase/config.toml`.

