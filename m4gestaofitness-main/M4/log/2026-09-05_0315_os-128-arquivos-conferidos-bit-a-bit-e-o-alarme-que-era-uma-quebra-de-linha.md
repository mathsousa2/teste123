---
data: 2026-09-05 03:15 UTC
titulo: Os 128 arquivos conferidos bit a bit — e o alarme que era uma quebra de linha
estado: FECHADO · storage 100% em São Paulo, conteúdo verificado, não só contagem
---

O Gustavo subiu o teto e o contrato de 86 MB entrou. **O storage está inteiro em São Paulo**, e
desta vez a conferência foi de **conteúdo**, não de contagem.

| | São Paulo | cópia local |
|---|---|---|
| arquivos | **128** | 128 |
| bytes | **212.820.449** | 212.820.449 |
| `care-photos` | 123 · 61.036.550 | idem |
| `legal-contratos` | 5 · 151.783.899 | idem |

## Como o conteúdo foi provado sem baixar nada

⭐ **O `eTag` que o S3 guarda em `storage.objects.metadata` é o MD5 do arquivo** — para upload em
uma parte só. Os dois PDFs pequenos bateram direto contra o `md5sum` local.

⭐⭐ **E para os grandes, que sobem em várias partes, o eTag é o MD5 da concatenação dos MD5 de cada
parte, com `-N` no fim.** Dá para recalcular localmente sabendo o tamanho do pedaço. Os três eTags
terminavam em `-2`, `-3` e `-6`, e **16 MiB por pedaço** explica exatamente essas contagens.
Recalculado:

```
BATE  6db89c5b41afa54617eef9ab75d2ef75-2   1-Aditivo-RDP.pdf              (21.846.517 B)
BATE  4f1a539a96891080b9a2eba4740152f7-6   2-Contrato-Locacao-RDP.pdf     (90.293.063 B)
BATE  ab635d58707ddd03065a5a1e19d48f09-3   1-Contrato-Locacao-...-262.pdf (39.349.926 B)
```

⭐ **E as 123 fotos numa impressão digital só:** o banco devolve
`md5(string_agg(name||'  '||etag, E'\n' order by name collate "C"))` e a mesma linha é montada
localmente com `md5sum`. Bateu: **`fecac12fed2a427d043bb2b0f17e29cd`**. Uma consulta e um comando
provam 123 arquivos.

## ⚠️ E o alarme falso que quase virou notícia

A primeira comparação das fotos deu **diferente** — `3cf9b07c…` contra `fecac12f…`. Não era o
conteúdo: **o `string_agg` não põe `\n` no fim, e o meu pipe punha.** Um `perl -0pe 's/\n\z//'` e os
dois viraram o mesmo número.

🔴 **É o §1 outra vez, e pela terceira vez esta semana: antes de levantar alarme, meça de novo.**
A diferença estava no meu jeito de calcular, não no dado. Um relatório que dissesse «as fotos
divergem» teria mandado alguém reconferir 123 arquivos à toa — e, pior, teria posto em dúvida uma
migração que estava certa.

## O laço com o banco

```
legal_documentos: 5 documentos, 5 com arquivo presente, 0 sem
bytes do banco = bytes do storage em todos    ✅
```

Ou seja: não é só que os arquivos existem — **cada linha de `legal_documentos` encontra o seu
arquivo, e o tamanho registrado bate com o tamanho armazenado.** O `sha256` que a tabela guarda
continua sendo o do arquivo original, e o eTag prova que o byte que subiu é o mesmo.

## Onde isso deixa a migração

- ✅ banco restaurado e conferido (82 tabelas, 294 constraints, 159 policies, 64/114 de ACL)
- ✅ **storage completo e verificado bit a bit**
- ⏳ os 6 segredos do Vault — 3 por nome, 3 pelo `update … set secret_id = vault.create_secret(…)`
- ⏳ `alter role worker_banco with login password '…';`
- ⏳ `fly secrets set` nos dois workers
- ⏳ o corte: seis linhas do `.env` e uma do `supabase/config.toml`

⚠️ **Pendência nova, de produto:** o `Global file size limit` está acima de 50 MB porque o teto de
gasto foi desligado. Se religar, o limite cai e contrato novo acima de 50 MB passa a ser recusado
pela tela. Decisão a tomar de propósito, não por esquecimento.

