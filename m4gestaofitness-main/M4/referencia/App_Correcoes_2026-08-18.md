---
tipo: referencia
area: finance
---

# Correções no app — 18/08/2026

Quatro frentes, todas publicadas e conferidas no ar em m4gestaofitness.com.br.

---

## 1. Limite de 1.000 linhas — o bug que quebrou o mapa da Rio das Pedras

**O que aconteceu.** A importação da EvoGear levou o catálogo de 973 para **1.252 produtos**. Duas telas liam `care_products` numa consulta única, e o Supabase corta em 1.000 linhas **sem dar erro**.

- **Pátio** (`src/lib/tools/patioCatalog.ts`): mostrava só 973 modelos; a EvoGear aparecia com 2.
- **Care → Mapa da unidade** (`src/routes/care.equipamentos.tsx`): pior, porque a consulta é ordenada por `created_at desc`. Os 502 produtos inseridos no dia (223 Buckler + 279 EvoGear) foram para o topo e empurraram 252 produtos antigos para fora das 1.000. Resultado: **os 88 produtos usados na Rio das Pedras ficaram todos de fora**, `productById` não os encontrava e as **177 máquinas** caíram no footprint padrão — a planta virou um tabuleiro de quadradinhos iguais de 80 × 80 cm.

Nenhum dado foi alterado ou perdido em momento algum: era só leitura truncada.

**Correção.** Leitura paginada em blocos de 1.000 via `.range()`, repetindo enquanto a página vier cheia. Aplicada em:

- `patioCatalog.ts` → `care_products`, `proj_equipamentos`
- `care.equipamentos.tsx` → `care_products`, `care_machines`, `care_models`, `care_brands`

**Conferido no ar:** o Pátio mostra 1.252 modelos; o mapa da Rio das Pedras desenha 124 pinos no térreo com **43 tamanhos distintos** e **zero** no valor de fallback.

👉 **Regra para o futuro:** toda leitura de tabela que pode passar de 1.000 linhas precisa de `.range()`. O helper `paginar` em `patioCatalog.ts` e `paginarCare` em `care.equipamentos.tsx` são o padrão. Ainda faltam paginar: `EtiquetasPanel.tsx` e `useCareUnitCounts.ts`.

---

## 2. Colisão de cache entre a tela do QR e a tela de equipamentos

`care.m.$code.tsx` usava as **mesmas chaves** do React Query que `care.equipamentos.tsx` (`["care","products"]`, `["care","machines"]`…), mas buscando **menos colunas**. Como o cache é persistido em IndexedDB, abrir um QR de máquina e depois ir ao mapa podia hidratar a tela com dados incompletos — produtos sem `length_cm`/`width_cm` (mesmo sintoma do item 1), sem `approved_at` (o filtro zeraria a lista inteira) ou máquinas sem `map_x`/`map_y` (todos os pinos sumiriam).

Corrigido: a tela do QR agora usa o namespace próprio `["care","m",…]`.

---

## 3. Pátio: exportação por marca

O Gustavo monta um pátio com várias marcas e manda para cada vendedor só a lista da marca dele. O filtro por marca já existia em "Filtros", mas o resultado saía contaminado.

**O que foi feito** (`useRecorteExport.ts`, novo hook compartilhado pelas duas rotas do pátio):

- **Chips de marca dentro da folha "Exportar"**, com a contagem de estações de cada uma. O recorte vale só para a exportação — não mexe na lista da tela — e se soma ao filtro ativo, se houver. Padrão: "Todas".
- **Itens fora do catálogo saem do arquivo** quando há marca escolhida (não pertencem a marca nenhuma), e os totais do rodapé passam a bater. Sem marca escolhida, o comportamento antigo continua.
- **Marca no nome do arquivo**: `patio-b-class-opcao-3-le-forzz.csv`, `…-le-forzz-movement.csv`, `…-3-marcas.csv`. Antes todos os arquivos tinham o mesmo nome e se sobrescreviam.
- **CSV ganhou as colunas Projeto, Opção e Data** no fim de cada linha, para o vendedor saber de que lista aquilo veio. Ficaram no fim, e não como cabeçalho de texto, para não quebrar a abertura no Excel e no Numbers.
- PDF, PNG, WhatsApp e Texto simples recebem exatamente o mesmo recorte.
- **Sem coluna de preço** em nenhuma saída.

**Conferido no ar** com o projeto B Class: 1 marca → só Le Forzz, 22 linhas; 2 marcas → nome com as duas; 3 marcas → `3-marcas`; "Todas" → 81 linhas, 5 marcas, nome sem sufixo.

---

## 4. Fotos faltando no PDF e no PNG do Pátio

**Sintoma.** O PDF exportado saía com parte das máquinas mostrando a plaquinha cinza do código em vez da foto. Num caso real: das 84 fichas, as **69 com foto externa** (CDN do fabricante) saíram todas, e **7 das 15 com foto no bucket privado** `care-photos` ficaram de fora.

**As fotos não tinham nada de errado.** Conferi as sete: existem no bucket (33 a 66 KB), assinam sem erro e carregam em 0,4 a 1,2 segundo.

**Causa.** Foto do bucket é privada e precisa de URL assinada, pedida em lote (~1 s de ida e volta). O `EquipFoto` só cria a tag `<img>` **depois** que a URL chega — antes disso desenha a plaquinha. E a rotina `esperarFotos` (`PatioPrint.tsx`) decidia que tinha terminado quando "a quantidade de `<img>` parou de crescer e todas estão completas". Ela contava só o que já era `<img>`, então era **cega para as fotos ainda sendo assinadas**: via as externas, achava o número estável por duas rodadas de 150 ms e mandava imprimir ~700 ms depois de montar. O teto de 6 s nunca chegava a ser usado.

**Correção.**
- `EquipFoto.tsx` marca a `div` com `data-foto="pendente"` quando o equipamento tem foto, o card está visível e a URL ainda não chegou.
- `esperarFotos` (`PatioPrint.tsx`) e a espera equivalente em `usePngComFotos.tsx` passam a exigir também que não haja nenhum pendente. **Os tempos limite não mudaram** (mínimo 400 ms, teto 6 s, intervalo 150 ms) — mudou só a condição de sair antes do teto, então o botão continua sem poder travar.
- `PatioFotos.tsx`: um lote de assinatura que falha volta a ser "não pedido", em vez de ficar marcado para sempre e deixar a plaquinha cinza até recarregar a página. **Sem** retentativa automática — só desmarcar.

**Conferido no ar** (com `window.print` neutralizado, medindo o DOM no instante da impressão): **84 imagens, 0 pendentes, 0 incompletas** nas duas execuções. Tempo de espera: **~7 s na primeira exportação depois de carregar a página** (nada assinado ainda) e **~1 s nas seguintes**. O custo do conserto é essa espera na primeira vez, limitada pelo teto de 6 s que já existia.

---

## Pendência aberta: ordem dos eixos no mapa do Care

O mapa desenha `length_cm` no eixo **horizontal** e `width_cm` no **vertical**. A prévia de footprint do cadastro de produto faz o **contrário**, e diz isso num comentário explícito. As duas telas se contradizem.

Não foi mexido, de propósito. A planta da Rio das Pedras foi montada à mão sob a convenção do mapa; inverter giraria **176 das 177 máquinas** em 90° (só uma é quadrada).

Existe um caminho seguro, levantado pelo Gustavo: trocar os eixos **e** somar 90° na `map_rotation` de cada máquina. Isso se cancela perfeitamente — um retângulo W×L girado 90° ocupa o mesmo espaço que um L×W girado 0°, e os dois giram em torno do mesmo centro. O resultado na tela seria idêntico, pixel por pixel. Vale também para a pílula do número (contra-rotacionada), para o cálculo da fonte (usa `rot % 180` junto com os eixos) e para a detecção de colisão.

Os dados cooperam: 177 máquinas, rotações apenas 0° (77), 90° (74) e 270° (26), nenhuma nula, nenhuma proposta de movimentação pendente. Somar 90 dá 90/180/0 — um `UPDATE` só, reversível com `-90`.

**A decisão que falta:** se "comprimento" significa a profundidade da máquina, o mapa está errado e vale fazer a migração, para toda máquina nova entrar com a orientação certa. Se comprimento é só "o lado maior", basta corrigir a prévia do cadastro — mesmo efeito final, zero escrita no banco.

Fallback de dimensão já foi unificado nos dois lados: **100 cm por eixo, independente** (antes o mapa usava 80 × 80 e derrubava os dois eixos se faltasse um só). Hoje nenhuma das 177 máquinas está sem dimensão, então isso é preventivo.

