---
data: 2026-09-04T16:15:00Z
titulo: O primeiro IPTU passou a corrente inteira — e o `erro` que é terminal por desenho
estado: RESOLVIDO E CONFERIDO — 11 campos gravados, 2 não encontrados, e eles são os do dinheiro
---

- ⭐ **A corrente L69→L74 rodou de ponta a ponta em produção pela primeira vez.** O IPTU da
  ACADEMIA · Rio das Pedras · exercício 2026 foi lido, extraído e gravado: **11 campos**,
  **9 encontrados**, **2 não encontrados**.

#### A sequência do dia, medida minuto a minuto

| UTC | o quê |
|---|---|
| 15:58 | Gustavo cria o contrato `iptu` ACADEMIA e sobe `IPTU - RDP.pdf` (155 KB, 1 página) |
| 15:59:22 → 15:59:49 | **Extração roda e a IA acerta:** `legal_ia_uso` registra `etapa=extracao`, `claude-opus-5`, **`ok=true`**, 1.904 caracteres, 5.191 tokens de entrada, 2.006 de saída, 23,9 s |
| 15:59:49 | 🔴 **O banco recusa a gravação:** `new row for relation "legal_campos" violates check constraint "legal_campos_campo_ck"`. Contrato vai para `extracao_status = erro`, **zero campos** |
| 16:04:29 | **Migration 29** aplicada — a `legal_campos_campo_ck` **deixa de existir** |
| 16:11 | Gustavo manda **reler**. OCR refaz a página, `ocr_status = ok`, 1 página lida. ⚠️ **A extração não volta** |
| 16:14:00 | Contrato recolocado em `pendente` à mão |
| 16:14:30 | Worker pega — **30 s exatos**, o `POLL_LEITURA_S` |
| 16:14:57 | ✅ `extracao_status = ok`, **11 campos gravados** |

#### 🔴 A causa raiz: gabarito e constraint em descompasso

- O perfil **`locacao` tem 8 campos** (`aluguel_mensal`, `dia_vencimento`, `imovel_endereco`,
  `imovel_matricula`, `indice_reajuste`, `inicio_vigencia`, `locador`, `prazo_meses`).
- O perfil **`iptu` tem 11 nomes completamente diferentes** (`area_construida`,
  `area_terreno`, `cadastro_imovel`, `contribuinte`, `endereco_imovel`, `exercicio`,
  `notificacao_numero`, `solicitante`, `total_a_pagar`, `uso`, `vencimento_primeira`).
- **A `legal_campos_campo_ck` só conhecia os 8 da locação.** ⭐ **Primeiro IPTU a passar por
  ali, e primeira vez que essa constraint foi exercitada.** O gabarito multi-categoria nasceu
  em 01/09; a constraint é mais velha e ninguém a revisitou.

#### 🔴 O achado de desenho, e este vale mais que o bug

- **`extracao_status = 'erro'` é terminal.** Lida a `legal_worker_extrair_pegar()`: ela só pega
  contrato com **`extracao_status = 'pendente'`**, e o resgate automático dela socorre **apenas**
  quem travou em `'rodando'` há mais de 20 minutos:
  ```sql
  update legal_contratos set extracao_status='pendente', extracao_erro='retomado apos parada do worker'
   where extracao_status='rodando' and coalesce(extracao_inicio,created_at) < now()-interval '20 minutes';
  ```
- 🔴 **Quem cai em `erro` nunca mais é pego, e não há botão na tela para isso.** O "Devolver"
  do arquivo mexe na **leitura**, não na extração. ⚠️ **E a tela mostra «na fila» para um
  contrato que no banco está em `erro`** — o rótulo mente para quem olha.
- ⚠️ **Foi exatamente isso que custou a rodada:** o Gustavo mandou **reler**, que era o que a
  tela sugeria, e reler não tocava no problema. **A leitura nunca esteve quebrada.**
- ⏳ **Duas pendências nascem daqui:** um caminho de retentativa para `erro` (botão, ou incluir
  `erro` no resgate com contador de tentativas), e o rótulo da tela deixar de chamar `erro`
  de «na fila».

#### ⭐ O que o resultado prova sobre o worker

- **`area_construida` e `area_terreno` voltaram como `tipo = decimal`, com `valor_num` 1651 e
  1607.** 🔴 **Isso só acontece com o worker novo.** Pelo registro de ontem, tipo sem
  tratamento cai no `default` e grava `num: null` — foi assim que o `percentual` foi
  descoberto. **Veio número, então o `decimalBR` está rodando.**
- ⭐ **Conclusão medida: o `fly deploy` do worker JÁ FOI FEITO.** A pendência que aparecia nos
  logs das 19:55 e 20:15 de ontem como «o único passo que falta» **está fechada**, e ninguém
  tinha registrado.

#### O que saiu, campo a campo

| campo | tipo | valor |
|---|---|---|
| `cadastro_imovel` | texto | `116.278.0069-6` |
| `endereco_imovel` | texto | `AV RIO DAS PEDRAS, 341 - JARDIM ARICANDUVA CEP 03453-000` |
| `exercicio` | numero | **2026** |
| `uso` | texto | `comercial` |
| `area_construida` | decimal | `1.651` → **1651** |
| `area_terreno` | decimal | `1.607` → **1607** |
| `contribuinte` | texto | ⚠️ `CNP) 07.124.783/0001-64 APIA INVESTIMENTOS E ADMINISTRACOES LTDA` |
| `solicitante` | texto | ⚠️ `GEMINI ADMINISTRACAO E PARTICIPACOES LTDA (CNP) 00.076.445/0001-55)` |
| `notificacao_numero` | texto | ⚠️ `01` — **confiança `media`**, único campo que não veio `alta` |
| **`total_a_pagar`** | moeda | 🔴 **NÃO ENCONTRADO** |
| **`vencimento_primeira`** | data | 🔴 **NÃO ENCONTRADO** |

- ⚠️ **`CNP)` é erro de OCR de `CNPJ`**, e apareceu nos **dois** campos que trazem CNPJ. Está
  gravado sujo. ⏳ Vale limpar na conferência, e vale pensar se o leitor deve normalizar CNPJ.
- ⚠️ **`notificacao_numero = "01"`** parece número de parcela, não de notificação. **Único
  campo com confiança `media` — o modelo sinalizou a dúvida.**

#### 🔴 Os dois que faltaram são justamente os que o Finance precisa

- **`total_a_pagar`** e **`vencimento_primeira`** são o dinheiro e a data. **O cadastro do
  Finance já tem 10× R$ 11.857,57, Fev/2026–Nov/2026 — mas isso o Gustavo digitou, não veio
  do documento.**
- ⭐ **A explicação provável não é falha do leitor, é o tipo do documento:** o arquivo é
  `papel = 'notificacao'`, uma **notificação de lançamento**, que traz cadastro, endereço,
  áreas e uso. **Valor a pagar e vencimentos moram no carnê / guia de recolhimento**, que é
  outro documento da mesma cadeia. ⚠️ **Hipótese, não medida** — não abri o PDF.
- ⭐ **E é exatamente o que a tela pedia:** o modal de importar diz *«Solte aqui outro
  documento desta cadeia»*. **A cadeia foi desenhada para mais de um papel, e este IPTU só tem
  um.**

#### Pendências

- ⏳ **Subir o carnê/guia do IPTU da ACADEMIA** e ver se os dois campos fecham. **É o teste que
  falta para a corrente estar provada inteira.**
- ⏳ **Retentativa para `extracao_status = 'erro'`** — botão na tela ou resgate com contador.
- ⏳ **O rótulo «na fila» mentindo sobre contrato em `erro`.**
- ⏳ **`CNP)` nos dois campos de CNPJ** — limpar, e decidir se o leitor normaliza.
- ⏳ **`notificacao_numero = "01"`** — conferir contra o papel.
- ⏳ **O ESTACIONAMENTO de Rio das Pedras** ainda não tem documento no Legal.
- ✅ **Fechada:** `fly deploy` do worker.
