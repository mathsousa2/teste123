---
data: 2026-09-03 19:30 UTC
titulo: A chave que não existe, e o botão de baixar que já estava no app
estado: FASE 0 FECHADA · correção de um erro meu
---

## O erro, e ele é grande

- Escrevi o `09_baixar_arquivos.sh` inteiro em volta da chave **`service_role`**, e mandei
  o Gustavo procurá-la no painel do Lovable. 🔴 **Essa chave não existe para esta conta.**
- A documentação do Supabase é explícita sobre projetos no Lovable Cloud: *«owned and
  managed by Lovable, not by your personal Supabase account»*, com **❌** para Dashboard e
  **❌** para service_role / DB access.
  <https://supabase.com/docs/guides/troubleshooting/identify-lovable-cloud-or-supabase-backend>
- ⚠️ **Isso já estava medido nesta mesma sessão.** Eu tinha registrado de manhã que o
  projeto pertence ao Lovable e que ele não abre o painel. Escrevi o script mesmo assim,
  sem ligar uma coisa na outra.
- 🔴 **E o pior: o botão de baixar já existia no app dele, escrito há semanas.**
  `src/routes/_authenticated/legal/contratos.tsx`, linha 180: um botão «Baixar o PDF» por
  documento, chamando `linkDoDocumento({ baixar: true })`, que assina uma URL de 60 s com
  o nome do arquivo. O comentário do código diz *«Ver e Baixar funcionam em qualquer
  `ocr_status`»*.
- ⭐ **A lição: medir na fonte vem antes de construir.** Eu construí uma ferramenta para um
  problema que a ferramenta dele já resolvia, e a peça central dela não existia.

## Um erro dentro do erro

- A primeira versão do script deixava a chave numa linha de `export`, dentro de um bloco
  que dava para colar inteiro. **Foi o que aconteceu:** o literal `cole-a-chave-aqui` virou
  a chave, e os 126 pedidos voltaram HTTP 400, um a um, até o fim.
- Nada foi baixado e nada corrompeu — conferi: **0 arquivos, 12 pastas vazias.**
- Consertei antes de descobrir que o script não tinha conserto possível: chave digitada em
  `read -s` (fora do histórico), recusa do que não parece chave do Supabase, prova de UM
  arquivo antes dos 126, e parada no primeiro 400/401/403. ⚠️ **Conserto bem-feito da coisa
  errada.**

## O que vale, medido

As policies do `storage.objects` são todas para `authenticated`, e a sessão do Gustavo
passa nas duas que importam:

| bucket | policy | condição |
|---|---|---|
| `legal-contratos` | `legal_bucket_admin` (ALL) | `is_approved(auth.uid())` + `has_role(admin)` |
| `care-photos` | `care-photos read` (SELECT) | pastas `products`/`produtos`/`bts` para qualquer autenticado, ou `care_is_membro` |

⭐ **A sessão do app lê os 126 arquivos. Nenhuma chave de administrador é necessária.**

## Fase 0 fechada

- ⭐ **«os contratos eu tenho, não precisa baixar»** — os três PDFs digitalizados são os
  originais que ele subiu, e a cópia deles é o arquivo dele. **Nunca estiveram só no
  Lovable.** Isso muda a conta do risco: o que não se refaz já estava seguro.
- As **123 fotos do `care-photos`** ficam de fora por decisão: catálogo de produto e fotos
  de ocorrência. ⏳ O caminho existe se um dia precisar — trecho no console com
  `createSignedUrls`, que o `PatioFotos.tsx` já usa.
- ⚠️ **O `09_arquivos_lista.tsv` continua valendo**: é o inventário, e num projeto novo os
  arquivos têm de voltar **com o mesmo caminho** — as tabelas guardam `storage_path`.

## O que ficou gravado no Mac

`~/Downloads/Contratos/backup-supabase/` — 19 arquivos, `shasum -a 256 -c` conferido.
O `00_LEIA-ME.md` e o `09_baixar_arquivos.sh` foram **reescritos** para dizer a verdade: o
script agora explica por que não funciona e sai com código 1, em vez de mandar procurar uma
chave inexistente. 🔴 **Script que mente é pior que script que falta.**

## Pendências

- ⏳ **Decidir o `decimal`** para `area_construida`/`area_terreno` — sem isso o primeiro
  IPTU lido grava `1` no lugar de `1234,5`. ⭐ Medido hoje: **`tipo` não é lido por nenhuma
  tela** (a tela puxa só `perfil, campo` do gabarito), então acrescentar um tipo é barato.
- ⏳ **`fly deploy`** do worker — ato do Gustavo, e melhor depois do `decimal`, para ser um
  deploy só.
- ⏳ **Publicar** o `63ff961b` (o denominador do «X de Y») — está em preview.
- ⏳ **As 4 perguntas ao Lovable**, com a 1 reformulada: não «transferir a posse», e sim
  **«dá para apontar o build para um Supabase da minha conta?»** — são perguntas diferentes
  e o agente respondeu a outra.
- ⏳ **Remedir as impressões digitais do `CLAUDE.md`**: 14 → 15 funções, 22 → 23 policies.
