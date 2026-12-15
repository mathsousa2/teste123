---
data: 2026-09-05T00:38:00Z
titulo: As 123 fotos saíram do Lovable pela primeira vez — 128 arquivos, byte a byte
estado: STORAGE COPIADO E CONFERIDO — falta subir no projeto novo
---

- ⭐⭐ **A última parte do M4 que não existia em lugar nenhum além do servidor da Lovable agora
  está no Mac do Gustavo.** As **123 fotos** do `care-photos` nunca tinham sido copiadas — a
  cópia de 03/09 trouxe só o inventário, e o `LEIA-ME` dela registrava isso como pendência
  aberta.

| bucket | arquivos | bytes | contra o banco |
|---|---|---|---|
| `care-photos` | **123** | **61.036.550** | ✅ idêntico |
| `legal-contratos` | **5** | **151.783.899** | ✅ idêntico |
| **total** | **128** | **212.820.449** | ✅ |

- ⭐ **Os bytes batem com a soma de `metadata->>'size'` em `storage.objects`.** 128 de 128,
  zero falha de download, zero arquivo truncado.
- **Onde:** `~/Downloads/Contratos/backup-supabase/storage-2026-09-05/`, com `00_LEIA-ME.md` e
  dois manifestos SHA-256 (123 e 5 linhas).

#### O caminho que funcionou, e por que os outros não

- **Pela sessão do próprio app**, no navegador logado: varredura recursiva com
  `POST /object/list`, assinatura em lotes de 50 com `POST /object/sign` (2 h de validade),
  download de cada URL e zip em memória.
- 🔴 **A chave `service_role` não existe para contas do Lovable Cloud** — foi o erro de 03/09,
  quando escrevi um script inteiro em volta dela.
- 🔴 **O botão Download da tela do Lovable não desce pasta** — medido em 04/09: seleciona as 5
  pastas da raiz do `care-photos`, o painel diz "5 items selected", e baixa **zero arquivo**.
  ⚠️ **A documentação da Lovable promete o contrário** (*"Multiple files download as a zip
  archive"*), e é verdade só para arquivos soltos.
- ⚠️ **O Chrome bloqueia o segundo download automático do mesmo site.** O `legal-contratos`
  ficou preso numa bolinha de permissão na barra de endereço até o Gustavo autorizar.
  **Registrar: em zip por bucket, o segundo em diante exige o clique dele.**

#### ⚠️ O `legal-contratos` cresceu e ninguém tinha notado

- O `LEIA-ME` de 03/09 diz **3 PDFs**. Hoje são **5**, e o bucket passou de alguns MB para
  **145 MB — um único arquivo tem 90 MB**. Os dois novos são o IPTU de hoje
  (`9a64bd84…/1-IPTU-RDP.pdf`) e a notificação de Av. Rio das Pedras 1793.
- ⭐ **É a demonstração prática do que o `LEIA-ME` avisava:** *«111.667 linhas e 203 MB é o
  menor que este banco vai ser»*. **Em dois dias já são 212.820.449 bytes.**

#### A estrutura, preservada de propósito

```
care-photos/bts|machines|occurrences|products|produtos/<uuid>/<arquivo>.jpg
legal-contratos/<uuid do contrato>/<n>-<nome>.pdf
```

🔴 **Subir no projeto novo com o MESMO caminho.** As tabelas guardam `storage_path`; caminho
diferente quebra o link dos contratos e das fotos, e quebra calado.

#### O que falta no Storage

- ⏳ **Criar os 3 buckets no projeto novo** — `care-photos`, `financiamentos`,
  `legal-contratos`, **todos privados**.
- ⏳ **Restaurar as policies do schema `storage`**, que não vieram no restore (foi só `public`).
- ⏳ **Subir os 128 arquivos.**
- ⚠️ `financiamentos` está **vazio** na origem. E o bucket `database_export_03_09_26` é o do
  próprio export — **não vai junto**.
