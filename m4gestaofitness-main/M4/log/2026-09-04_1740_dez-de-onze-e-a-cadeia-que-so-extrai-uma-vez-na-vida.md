---
data: 2026-09-04 17:40 UTC
titulo: Dez de onze no IPTU, e a cadeia que só extrai uma vez na vida
estado: MEDIDO EM PRODUÇÃO · L79 escrito e entregue, não construído
---

## O resultado

- **A Notificação de IPTU da RDP foi lida inteira: 10 campos de 11.** Cadeia
  `9a64bd84-4223-4413-94db-bb6288e90047`, documento `1c77825a-af96-41c7-ba0c-1145ace36458`.
  OCR às **17:28:35** (1 página, **2.314 caracteres**), extração das **17:34:48 às 17:35:15**
  — 27 segundos.
- **O único campo que faltou é `solicitante`**, e ele é o único `obrigatorio = false` dos onze.
- Os dez que passaram, com o valor gravado:

| campo | valor |
|---|---|
| `cadastro_imovel` | 116.278.0069-6 |
| `exercicio` | 2026 |
| `notificacao_numero` | 01 *(o «NL» do cabeçalho, que é o que o gabarito pede)* |
| `contribuinte` | APIA INVESTIMENTOS E ADMINISTRACOES LTDA - CNPJ 07.124.783/0001-64 |
| `endereco_imovel` | AV RIO DAS PEDRAS, 341 - JARDIM ARICANDUVA CEP 03453-000 |
| `uso` | comercial |
| `area_terreno` | 1.607 |
| `area_construida` | 1.651 |
| `total_a_pagar` | 118.575,70 |
| `vencimento_primeira` | 22/02/2026 |

- ⭐ **`total_a_pagar` escolheu 118.575,70 e não os 122.953,84 do IMPOSTO CALCULADO.** O texto
  do gabarito consertado pelo L77 fez o trabalho dele.

## O achado principal: o modelo resolveu o formulário sozinho

- 🔴 **A REGRA 2 exige que o trecho citado exista CONTÍGUO na página.** Num formulário isso é
  hostil: `pdftotext` emite os rótulos num grupo e os valores em outro, então
  «Área construída (m²): 1.651» **não existe** como sequência no texto.
- ⭐ **O modelo percebeu e citou o BLOCO INTEIRO**, rótulos e valores juntos, e explicou na
  `observacao` como fez a correspondência posicional:
  - `area_construida` → *«Valores em coluna separada dos rótulos pelo OCR; 1.651 é o primeiro
    da lista, confirmado pelo demonstrativo (ÁREAS (M2) CONSTRUÍDA 1.651).»* — **ele conferiu
    o próprio resultado contra outro ponto do documento.**
  - `area_terreno` → *«OCR separa rótulos e valores; Área total corresponde ao terceiro valor
    (1.607), igual à área incorporada.»*
- ⚠️ **`total_a_pagar` trouxe uma `observacao` factualmente errada:** «Coincide numericamente
  com o IMPOSTO CALCULADO/TOTAL DOS IMPOSTOS». **Coincide com o TOTAL DOS IMPOSTOS; não
  coincide com o IMPOSTO CALCULADO**, que é 122.953,84. O valor está certo, a nota está
  errada — e a nota é o que uma pessoa lê na hora de conferir.

## Por que `solicitante` caiu

- Sem `-layout`, «Solicitante:» e «GEMINI ADMINISTRACAO E PARTICIPACOES LTDA» ficam separados
  por ~200 caracteres — o bloco VALOR A PAGAR inteiro entra no meio. Para citar contíguo o
  modelo teria de arrastar o bloco todo, e não arrastou.
- **A instrução do worker pede a coisa errada para formulário.** `REGRAS_DE_TODA_CATEGORIA`,
  regra 2: *«uma cópia LITERAL do documento, com pelo menos uma frase inteira em volta do
  valor»*. ⚠️ **«uma frase inteira» é linguagem de prosa.** Num formulário não há frases, e o
  que salva é copiar o bloco — que é o que o modelo fez nos outros cinco, por conta própria.
- ⏳ **Conserto proposto e não feito:** acrescentar à regra 2 que, quando rótulo e valor
  estiverem separados no texto, o trecho é o **bloco contíguo que contém o valor**, mesmo que
  arraste células vizinhas. É edição no `leitor-extrai.js` e exige deploy na Fly.

## 🔴 Erro meu, e é o mesmo erro duas vezes

- **Primeiro elogiei o `-layout`** e escrevi comentário no worker dizendo que ele *«preserva a
  disposição em colunas e caixas, que é justamente o caso deste documento»*.
- **Depois culpei o `-layout`** pelas cinco recusas e escrevi outro comentário dizendo que a
  lição era a contiguidade.
- ⭐ **As duas vezes atribuí ao flag o que é da GEOMETRIA DO DOCUMENTO.** Medido: `-layout`
  cola os pares que estão lado a lado e separa os empilhados; o modo cru faz o inverso.
  **Não existe flag que ganhe.** Trocar o flag trocou quais campos quebram — consertou
  `vencimento_primeira` e quebrou `solicitante`, que passava antes.
- ⚠️ **Erro meu nº 2, no mesmo assunto:** antes de o Gustavo rodar o `update`, simulei a
  REGRA 2 no texto novo e **previ que quatro campos continuariam recusados**. Passaram todos os
  quatro. **Minha simulação chutou o que o modelo citaria, e chutou errado.** Simulação
  pessimista continua sendo simulação — a medição custava 30 segundos e eu já tinha o pedido
  na mão.

## 🔴 O buraco estrutural: uma cadeia extrai uma vez na vida

- Reenviar para leitura **refaz o OCR e não refaz a extração**. Medido: OCR novo às 17:28:35,
  `extracao_status` parado em `'ok'` das 17:23:01 — **a ficha na tela era derivada de um texto
  que já não existia.**
- **Varrido o `src/` inteiro: `extracao_status` só aparece no `types.ts` gerado.** Nenhum
  código de aplicação escreve nele. Quem escreve é só o banco:
  - o `default` da coluna → `'pendente'`, **na criação da cadeia e só ali**;
  - `legal_worker_extrair_pegar` → `pendente` → `rodando` (e o resgate dos 20 min);
  - `legal_worker_extrair_concluir` → `rodando` → `ok`/`erro`.
- 🔴 **Consequência:** melhorar o leitor não alcança nada que já foi lido. Toda a corrente de
  hoje — L73, L74, L76, L77, o gabarito no banco, o `pdftotext` — seria invisível para
  qualquer cadeia já lida.
- **Custou dois `update` rodados à mão hoje**, direto no editor de SQL do Lovable. ⚠️ **Os dois
  foram escrita direta no banco, fora de migration** — dívida conhecida, sem efeito
  estrutural (só mexeram em estado de fila de uma cadeia).

## L79 — escrito, entregue, não construído

- `prompt_L79_reler_um_documento_volta_a_refazer_a_ficha.txt`. **Uma migration
  (`0030_legal_reler_volta_para_a_fila.sql`), uma função, um bloco `if`.**
- ⭐ **A regra:** *se o TEXTO mudou, a ficha derivada dele está velha.* Por isso a volta para a
  fila mora em **`legal_worker_concluir`** — onde o texto muda —, e não em
  `reenviarParaLeitura`, que é só um dos caminhos. O «acrescentar documento a uma cadeia
  existente», que ainda não existe, já nasce coberto.
- **Três travas, todas em `ocr_status <> 'ok'`:** só quando `_ok`; só quando nenhum documento
  está pendente/rodando; só quando nenhum está em erro. ⭐ **É exatamente o predicado que
  `legal_worker_extrair_pegar` usa** — quem enfileira e quem desenfileira passam a concordar
  sobre o que é uma cadeia pronta.
- ⭐ **Só é seguro por causa do bloco `igual` de 31/08**, que preserva `conferido_em`,
  `conferido_por` e `valor_confirmado` quando a releitura devolve os mesmos sete campos.
- ⚠️ **Mudança de comportamento declarada no prompt:** as duas cadeias de locação estão
  `conferido` com 8 campos cada; na próxima releitura delas a extração roda de novo, e campo
  que voltar diferente perde a conferência. Está certo — valor diferente é conferência velha —
  mas é novo.
- **`reenviarParaLeitura` não é tocada de propósito:** dois lugares escrevendo a mesma regra é
  a regra em dois lugares.

## Impressões digitais remedidas — 04/09/2026 17:40 UTC

```
funções legal_worker_*                    → 15
  as 14 sem legal_worker_concluir         → ca7cf199073557df19e2f3faba158203
  ACL de legal_worker_concluir            → postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres
legal_worker_* alcançáveis por anon       → 0   🔴 tem de ser sempre zero
policies legal%                           → 23
legal_campos                              → 27  (16 locação + 11 IPTU)
legal_gabaritos                           → 19
drizzle.__drizzle_migrations max(id)      → 30  (arquivo 0029)
```

- **Cadeias:** ACADEMIA/locacao/`conferido`, ESTACIONAMENTO/locacao/`conferido`,
  ACADEMIA/iptu/`lido` — **as três com `extracao_status = 'ok'`.**

## Pendências

- ⏳ **L79 no Lovable** — escrito, entregue, não enviado.
- ⏳ **A regra 2 do worker** (bloco contíguo em vez de «frase inteira»), para pegar
  `solicitante`. Edição no Mac + deploy na Fly.
- ⏳ **O aceite de verdade do L79:** a próxima releitura do IPTU tem de fechar sozinha, **sem
  nenhum `update` à mão**. É essa a prova.
- ⏳ **Conciliação de dois lados** — P1 a P7 de `M4/Legal_Vinculo_e_Conciliacao_Desenho_2026-09-04.md`.
  P1 (a porta no Legal) e P2 (acrescentar documento a cadeia existente) andam sozinhos.
- ⏳ **As 4 perguntas ao suporte do Lovable**, escritas e não enviadas.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`) — o clone está velho em `63ff961b`.
- ⏳ **§8 do desenho:** casa do `indice_reajuste`/`dia_vencimento`; se `cadastro_imovel` entra
  no cadastro do Finance; IPTU com parcelas desiguais; a árvore agrupando
  IMÓVEL › ACADEMIA › [Contrato, IPTU].
