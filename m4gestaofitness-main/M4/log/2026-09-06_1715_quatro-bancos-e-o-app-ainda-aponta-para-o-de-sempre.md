---
data: 2026-09-06 17:15 UTC
titulo: Quatro bancos — e o app ainda aponta para o de sempre
estado: MEDIDO, uma pergunta aberta para o Gustavo
---

## O truque que discriminou

Os nove eixos batem entre origem e destino **por construção** — é uma cópia fiel, então eles não
dizem *onde eu estou*. ⭐ **`pg_postmaster_start_time()` diz:** duas instâncias diferentes ligam em
momentos diferentes, e isso nenhuma cópia reproduz.

| instância | ref | ligada desde | `legal_documentos` |
|---|---|---|---|
| **Lovable Cloud** — onde o `.env` aponta **e** onde o `query_database` do MCP da Lovable chega | `umwcyhvhtukgknhrvvee` | **25/06/2026** | **5** |
| **São Paulo** — a cópia, `sa-east-1`, os nove eixos idênticos | `mfksixaunpfmzbhfwqqq` | 05/09 01:15 | 5 |
| **Ensaio** — `us-east-1`, criado 21/08 | `nygydokpmwsiznoelbac` | 04/09 16:47 | **3** (defasado) |

- ⭐ **São quatro refs no total, contando o ensaio e o do Lovable**, e só dois aparecem no
  `list_projects` — o do Lovable Cloud vive na organização da Lovable, não na do Gustavo. **É por
  isso que ele não estava na lista e eu quase não o teria encontrado.**
- **O `umwcyhvhtukgknhrvvee` aparece em `src/integrations/supabase/{client,client.server,auth-middleware}`,
  em `src/lib/pwa/sw-auth-mirror.ts` e no `.env`** — e em **nada** que esteja commitado (o `.env`
  não entra no git). Só o host, que é público; **não toquei em chave nenhuma.**

## 🔴 A pergunta que fica

**A cópia está provada fiel. O que eu NÃO consegui provar é se o APP já foi apontado para São
Paulo.** O `.env` do clone ainda traz o host do Lovable Cloud — **mas o `.env` é gerado pela
Lovable**, então o do clone pode estar velho. Tentei ler o bundle de produção pelo shell da ponte e
a rede de lá recusa o domínio (**403 no proxy**; `github.com` passa, `m4gestaofitness.com.br` não).

⚠️ **A consequência é grande:** se a virada já aconteceu, **o `query_database` do MCP da Lovable
virou o instrumento errado** — eu estaria medindo o banco antigo achando que é o vivo. Todas as
minhas conferências de banco desta e da sessão anterior passaram por ele.

## O erro meu de hoje

- 🔴 **Eu disse que o `package-lock.json` tinha sido regenerado** porque vi os dois lockfiles com
  `mtime` de 03/09 16:09 no disco, e sugeri que a regra do §5 poderia estar vencida.
- **Medido no git: `bun.lock` mudou em 31/08; `package-lock.json`, em 26/06.** ⭐ **A regra do §5
  está certa: o `package-lock` É fóssil.** O que eu li foi o carimbo do *checkout*, não o da
  mudança.
- ⭐ **`mtime` em clone é quando o arquivo foi escrito no disco, não quando o conteúdo mudou.** É a
  mesma família de erro da sessão inteira: **li um proxy e tratei como a coisa.**

## O chão da construção — o que já está pronto

- **`bun 1.4.2` instalado** na VM Linux da ponte, em `$HOME/.local/bin`, pelo registro do npm
  (sem `curl | bash`). ⚠️ **É scratch da sessão, fora de `mnt/` — nada da máquina do Gustavo foi
  tocado.**
- **Falta o worktree.** O Gustavo autorizou e pediu para esperar a outra conversa terminar.
- **E quando ele existir, o install é `bun install --frozen-lockfile`** — confirmado pelo git,
  não pelo `mtime`.

## Pendências

- ⏳ **Responder: a virada do app já foi feita?** Trava o que eu uso para medir banco.
- ⏳ **O worktree**, ao sinal do Gustavo.
- ⏳ **L93 publicado?** Não sei; L91 e L92 foram.
- ⏳ **P3–P6**; decisões do §8; data e NL no cadastro do ACADEMIA; o seletor de papel.

