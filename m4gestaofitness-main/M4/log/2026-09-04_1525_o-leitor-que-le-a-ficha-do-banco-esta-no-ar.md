---
data: 2026-09-04 15:25 UTC
titulo: O leitor que lê a ficha do banco está no ar — e ainda não leu nada
estado: NO AR, deployment-01M1PG29XC6X09BG7NACKWP575 · sem prova de comportamento
---

- **`fly deploy -c fly.leitor.toml` feito pelo Gustavo**, às 15:20 UTC. App
  **`m4-worker-leitor`**, imagem `deployment-01M1PG29XC6X09BG7NACKWP575`, 110 MB.
  Máquina `e82d1e90a23008` em `gru`, versão 22, **started**; a `7811d37df425d8` é standby.

- **Fecha a corrente L69 → L74.** O leitor não conhece mais campo por nome nem categoria por
  nome: `agenda-leitor.js` lê `perfil` de `legal_worker_extrair_pegar()` e passa `--perfil`;
  `leitor-extrai.js` monta prosa, campos, esquema JSON e o preenchimento de faltantes a
  partir de `legal_worker_perfil` e `legal_worker_gabarito`. ⭐ **Categoria nova deixou de
  precisar de deploy.**

- O `Dockerfile.leitor` roda `node --check` nos três arquivos durante o build — passou lá
  também (etapa `[8/9]`).

- **Log da subida:**
  `[leitor-agenda] de pé · confere a fila a cada 30s · até 3 documento(s) por rodada` e
  `fila agora · pendentes 0 · rodando 0 · ok 3 · com erro 0`.

## 🔴 O que ISSO NÃO prova

- **Prova que o `agenda-leitor.js` subiu. NÃO prova que o `leitor-extrai.js` funciona.**
  O extrator só roda quando há cadeia na fila de extração, e a fila está vazia: as duas
  cadeias estão `extracao_status = ok` desde 31/08, com todo o OCR pronto.
- ⚠️ **Sintaxe não é comportamento.** O `node --check` do build e o meu comparador das 19
  conversões dizem que o código está certo; **nenhum documento passou pelo prompt novo.**

## O teste que falta, e o preço de cada um

- ⭐ **O IPTU de Taipas é o teste que não custa nada** — cadeia nova, sem conferência a
  perder, e exercita tudo de uma vez: a prosa do IPTU, os 11 campos, o `decimal` das áreas
  e o `usa_faixas = false` (que tira a lista `faixas` do esquema inteiro).
- ⚠️ **Reler uma cadeia existente NÃO é de graça.** `legal_worker_campo` preserva
  `conferido_em` **só se a releitura devolver exatamente o mesmo** valor, trecho, página e
  documento. **O prompt mudou** — a lista dos 8 campos entrou nele —, e um `trecho` um pouco
  diferente zera aquela conferência.
- **Medido, o que cada cadeia tem a perder:**
  **ACADEMIA** 1 campo de 8 conferido, 0 faixas de 4 → **1 a perder.**
  **ESTACIONAMENTO** 6 campos de 8, 3 faixas de 3 → **9 a perder.**
  Se for para reler, **é a ACADEMIA**.

## Pendências

- ⏳ **Cadastrar o IPTU de Taipas** — é o teste de ponta a ponta.
- ⏳ **L75** (Locação → Imóvel) e **L68** (a marca parar de dizer «contrato») escritos e não
  rodados.
- ⏳ **Publicar** o `63ff961b` — o denominador do «X de Y» continua só em preview.
- ⏳ **Fundir a branch `claude/claude-md`** (`9ce4b510`). O shell da ponte não faz `push`.
- ⏳ **As 4 perguntas ao suporte do Lovable**, com a 1 reformulada.
- ⏳ **As três decisões do §8** de `M4/Legal_Vinculo_e_Conciliacao_Desenho_2026-09-04.md`.
- ⚠️ **`flyctl` desatualizado** no Mac (v0.4.96 contra v0.4.99) — avisou no fim do deploy.
  Não atrapalhou nada.
