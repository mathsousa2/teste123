---
data: 2026-09-04 17:55 UTC
titulo: Onze de onze no IPTU, e o laço que fechou sozinho pela primeira vez
estado: NO AR E CONFERIDO — L79 no banco, worker na Fly (deployment-01M1PRME6M21XPJQRM4Q751YKX)
---

## O resultado

- **A Notificação de IPTU da RDP foi lida com 11 campos de 11.** Nenhum `nao_encontrado`.
- 🔴 **E o laço fechou SOZINHO: zero `update` à mão.** É essa a prova do L79, e ela é o número
  mais importante do dia:

```
OCR fim              17:51:54
extração início      17:51:58   ← 4 segundos depois, sem ninguém tocar em SQL
extração fim         17:52:26   ← 28 segundos
```

- Antes disso, **duas releituras hoje precisaram de `update` manual** no editor de SQL do
  Lovable para sair de `extracao_status = 'ok'`.

| campo | valor |
|---|---|
| `cadastro_imovel` | 116.278.0069-6 |
| `exercicio` | 2026 |
| `notificacao_numero` | 01 |
| `contribuinte` | APIA INVESTIMENTOS E ADMINISTRACOES LTDA - CNPJ 07.124.783/0001-64 |
| `solicitante` | **GEMINI ADMINISTRACAO E PARTICIPACOES LTDA (CNPJ 00.076.445/0001-55)** |
| `endereco_imovel` | AV RIO DAS PEDRAS, 341 JARDIM ARICANDUVA CEP 03453-000 |
| `uso` | comercial |
| `area_terreno` | 1.607 |
| `area_construida` | 1.651 |
| `total_a_pagar` | 118.575,70 |
| `vencimento_primeira` | 22/02/2026 |

## O que consertou o `solicitante`

- **Uma frase de instrução no worker**, em `REGRAS_DE_TODA_CATEGORIA`, regra 2.
- Antes: *«uma cópia LITERAL do documento, com pelo menos **uma frase inteira** em volta do
  valor»*. ⚠️ **«Uma frase inteira» é linguagem de PROSA, e formulário não tem frases.**
- Depois: *«EM FORMULÁRIO E EM TABELA o rótulo e o valor quase nunca saem colados: o texto
  costuma trazer os rótulos num grupo e os valores em outro, na mesma ordem. NÃO junte os dois
  com a mão — isso monta uma frase que não existe no documento e o campo é recusado. Copie o
  BLOCO como ele está, com os rótulos e os valores vizinhos junto, e diga em `observacao` qual
  posição do bloco você usou.»*
- ⭐ **Não foi invenção: foi transcrever o que o modelo já fazia sozinho.** Na leitura anterior
  ele tinha resolvido cinco campos assim por conta própria; só o `solicitante` — separado do
  rótulo por ~200 caracteres, com o bloco VALOR A PAGAR inteiro no meio — não recebeu esse
  tratamento.
- **Arquivo:** `~/worker-banco/leitor-extrai.js`, 838 → **853 linhas**. Backup
  `leitor-extrai.js.bak-antes-bloco-contiguo-20260904` (md5 do original
  `9754deaebe25fbda5914f05d1171350f`). Deploy `deployment-01M1PRME6M21XPJQRM4Q751YKX`.

## ⭐ O efeito colateral bom: as observações ficaram auditáveis

A instrução pediu que o modelo dissesse **qual posição do bloco** usou. Ele passou a dizer, e
isso transforma cada campo numa afirmação que uma pessoa consegue conferir sem reabrir o PDF:

- `area_terreno` → *«usei a 3ª posição do grupo de valores (Área total = 1.607), não a Área
  incorporada (1ª posição)»*
- `solicitante` → *«Rodapé em bloco: rótulos (Data de Emissão / Número do Documento /
  Solicitante) e valores separados pela tabela; usei a 3ª posição do grupo de valores
  (07/04/2026, 1.2026.001107531-6, GEMINI…)»*
- `exercicio` → *«usei a 2ª posição do grupo de valores (CADASTRO=116.278.0069-6,
  EXERCÍCIO=2026, NL=01, FATO GERADOR=01/01/2026)»*
- `endereco_imovel` → *«usei o bloco "Local do Imóvel", não o endereço para entrega da
  notificação (idêntico neste caso)»* — **ele reparou que havia dois candidatos e disse qual
  escolheu.**

⭐ **E a observação errada de 17:35 sumiu.** Naquela leitura o `total_a_pagar` trazia *«Coincide
numericamente com o IMPOSTO CALCULADO/TOTAL DOS IMPOSTOS»*, o que era falso — não coincide com
o IMPOSTO CALCULADO (122.953,84). Agora diz *«Não confundido com IMPOSTO CALCULADO
122.953,84.»* **Ninguém pediu esse conserto; ele caiu junto.**

## L79 conferido no banco

- `legal_worker_concluir` ganhou o bloco `if _ok then … extracao_status = 'pendente' …`, com o
  predicado `ocr_status <> 'ok'` — **o mesmo que `legal_worker_extrair_pegar` usa.**
- **Conferido palavra por palavra:** o `delete` da sobra de páginas e o `update` do `status`
  continuam idênticos, com os comentários originais.
- `CREATE OR REPLACE` preservou a ACL: `postgres=X/postgres | service_role=X/postgres |
  worker_banco=X/postgres`.
- **As outras 14 funções não mudaram:** `ca7cf199073557df19e2f3faba158203`.
- **A migration não moveu nenhum dado**: as três cadeias seguiram em `extracao_status = 'ok'`
  logo depois de aplicada.

## Impressões digitais — 04/09/2026 17:55 UTC

```
funções legal_worker_*                    → 15
  as 14 sem legal_worker_concluir         → ca7cf199073557df19e2f3faba158203
legal_worker_* alcançáveis por anon       → 0   🔴 tem de ser sempre zero
policies legal%                           → 23
legal_campos                              → 27  (16 locação + 11 IPTU)
legal_gabaritos                           → 19
drizzle.__drizzle_migrations max(id)      → 31  (arquivo 0030)
```

## ⚠️ O que ficou por provar

- 🔴 **O bloco `igual` de 31/08 não foi exercitado.** A cadeia do IPTU estava `lido`, sem
  nenhuma conferência a perder. **A promessa de que uma releitura preserva `conferido_em`,
  `conferido_por` e `valor_confirmado` continua não medida em produção** — e agora ela importa
  mais, porque o L79 faz a extração rodar sozinha.
- ⚠️ **A primeira releitura de uma cadeia de locação vai testar isso na prática**, com 8 campos
  conferidos em cada uma. Campo que voltar diferente perde a conferência — está certo, mas é a
  primeira vez.
- ⚠️ `endereco_imovel` perdeu o « - » entre número e bairro (era «341 - JARDIM ARICANDUVA»,
  virou «341 JARDIM ARICANDUVA»). Cosmético, e mais literal do que antes.

## Pendências

- ⏳ **Conciliação de dois lados** — P1 a P7 de
  `M4/Legal_Vinculo_e_Conciliacao_Desenho_2026-09-04.md`. P1 (a porta no Legal) e P2
  (acrescentar documento a cadeia existente) andam sozinhos.
- ⏳ **As 4 perguntas ao suporte do Lovable**, escritas e não enviadas.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`) — o clone está velho em `63ff961b`, e o
  §7 do `CLAUDE.md` ainda traz as impressões digitais de 03/09 (22 policies, 14 funções).
- ⏳ **§8 do desenho:** casa do `indice_reajuste`/`dia_vencimento`; se `cadastro_imovel` entra no
  cadastro do Finance; IPTU com parcelas desiguais; a árvore agrupando
  IMÓVEL › ACADEMIA › [Contrato, IPTU].
- ⏳ **`care_mark_invite_sent`** merece a guarda que todas as outras funções têm.
- ⏳ **Nada do IPTU está publicado em produção** — tudo isto é preview.
