---
tipo: referencia
area: care
---

# Extração Buckler → catálogo M4 (care_products)

**Data:** 18/08/2026
**Fontes:** bucklerfit.com.br (site oficial, Webflow) + catálogo PDF oficial Buckler (88 páginas, enviado pelo Gustavo)
**Resultado:** **226 produtos** da marca Buckler no catálogo M4 (antes eram 3).

---

## 1. O achado mais importante

A primeira varredura do site tinha capturado **128 produtos**. Ao conferir a completude pelas páginas de categoria (`/category/todos`, `/category/pin-loaded`, `/category/plate-loaded`, `/category/cable-cross`, `/category/benches-and-racks`, `/category/cardio`, `/category/robozao`, `/category/duet|infinite|prime`), o catálogo real são **226 produtos**.

Faltavam 98 itens, incluindo **duas séries inteiras**:

- **Prime HS** (Plate Loaded) — 43 máquinas
- **Prime M2** (Pin Loaded) — 22 máquinas
- **Infinite LD-2005 a LD-2011** e **M7PRO-2003 a M7PRO-2009**
- **Prime FW-2010 a FW-2029** (bancos e suportes)
- Remo (Rower) e Stepper

O site **não tem sitemap.xml** (404). A lista completa só sai pelas páginas de categoria.
👉 *Regra para as próximas marcas: nunca considerar a varredura completa sem um segundo caminho independente de listagem.*

---

## 2. Conferência feita (nenhum valor entrou sem dupla checagem)

| Camada | O que foi feito | Resultado |
|---|---|---|
| Dois parsers independentes | Duas implementações diferentes leram as 226 páginas (nome, dimensões, pesos, pilha, foto) | **0 divergências** nas 226 |
| PDF × site | 42 códigos presentes nas duas fontes; 17 com dimensão nas duas | **0 conflitos** |
| Faixa/plausibilidade | C, L e A conferidos contra faixas físicas realistas | 8 suspeitos → investigados um a um |
| Fichas duplicadas | Busca por produtos diferentes com ficha técnica idêntica | 7 erros do fabricante encontrados |
| Fotos | HTTP GET em cada foto + tamanho mínimo | 221 URLs distintas, **todas OK** |
| Pós-gravação (banco × fonte) | 226 linhas × 13 campos | **0 divergências** |
| Pós-gravação (banco × site ao vivo) | Terceira leitura do site, comparando com o que ficou gravado | **0 divergências** |

### Ordem dos eixos: **C × L × A** — confirmada 3 vezes
- **LD-2011**: catálogo do RDP (digitado à mão) 280 × 173 · site/PDF `2805x1725x1545`
- **FM-1024F**: catálogo do RDP 230 × 187 · site `2300x1870x1120`
- Consistência interna das 201 máquinas com dimensão

---

## 3. Erros do fabricante encontrados (dimensão **não** importada)

Nestes 7 casos a Buckler publica, para o produto, a ficha técnica de **outro** produto. Como uma metragem errada estraga o planejamento do pátio, a dimensão ficou **em branco** e o valor publicado está registrado no campo *notes* de cada produto.

| Código | Produto | Ficha publicada é a de | Valor publicado (não importado) |
|---|---|---|---|
| FM-2007 | Smith (Prime) | FM-1024D Leg Press 45° | 2200×1850×1570 mm |
| FW-2006 | Banco Romano (Prime) | FM-2006 Multiestação 8 (inclui pilha de 567 kg!) | 4850×3400×2230 mm |
| LD-1016 | Tríceps Máquina | LD-1002 Supino Horizontal (**erro está no PDF oficial**) | 1880×1950×850 mm |
| HS-1033 | Hack Squat | HS-1021 Mesa Flexora Unilateral | 1500×1450×950 mm |
| HS-1048 | Crucifixo Inclinado | HS-1036 Antebraço | 1090×580×1190 mm |
| FW-2023 | Suporte Halteres 5 pares | FW-2009 Banco Reto | 1550×570×450 mm |
| M2-1023 | Cadeira Flexora | M2-1011A/B Tríceps | 1720×1080×1600 mm |

**Outro erro corrigido:** LD-2011 Leg Press é publicado (site **e** PDF) como `28053x1725x1545mm`. É um dígito a mais — o correto é `2805`, confirmado pela medida de 280 cm que já estava no catálogo do RDP.

**Mantidos com observação:** HS-1020 (Panturrilha em pé) e HS-1032 (Encolhimento de ombro) compartilham ficha — são máquinas de estrutura equivalente, então o valor foi mantido.

---

## 4. O que entrou

| Linha | Setor | Qtde | Com dimensão |
|---|---|---|---|
| Duet | musculação | 10 | 10 |
| Infinite | musculação | 58 | 57 |
| Infinite | peso livre | 24 | 20 |
| Infinite | cardio | 7 | 5 |
| Prime | musculação | 70 | 66 |
| Prime | peso livre | 38 | 27 |
| Prime | cardio | 7 | 5 |
| Cardio (sem série) | cardio | 12 | 11 |
| **Total** | | **226** | **201** |

- **Grupos musculares:** 248 vínculos em 179 produtos. Os 47 sem grupo são os 26 de cardio, os 13 acessórios (halteres/anilhas/barras), os 7 suportes de barra/halteres/anilhas e o HS-1040 (cervical 4 vias — não há grupo correspondente na tabela).
- **Tipo de carga:** 66 bateria (Pin Loaded + Cable Cross), 72 anilheiro (Plate Loaded + Smith + leg press), 88 sem carga (bancos, racks, cardio, acessórios).
- **Fotos:** todas as 226 apontam para o CDN oficial da Buckler (exceto as 3 linhas antigas, que mantiveram a foto que o Gustavo já tinha subido).
- **Conjugadas:** 15 (as 8 Duet de dupla função + LD-1004, LD-1007, LD-1008, M7PRO-1009, M7PRO-1011, M2-1015, M2-1017).
- Sem dimensão (25): 13 acessórios, 4 esteiras (o site só publica a superfície de corrida), 1 bicicleta, e os 7 casos de erro de ficha acima.

### Linhas antigas do RDP
Os 3 produtos Buckler que já existiam (**FM-1024F Hack Squat**, **LD-2011 Leg Press Articulado**, **LD-2003 Squat Articulado**) foram **atualizados no lugar** — mesmo id, nome e foto que o Gustavo cadastrou preservados, com dimensões, linha, tipo de carga, URL e ficha técnica preenchidos. Nenhum registro duplicado foi criado. Nenhuma máquina do RDP aponta para eles hoje (0 vínculos em `care_machines`).

---

## 5. Observações sobre a marca

- **A linha "Infinite" é fabricada pela Realleader USA** — as páginas dessas máquinas no PDF trazem o logo da Realleader. A Buckler revende. Vale confirmar com o vendedor antes de orçar.
- **"Robozão"** não é uma linha: é uma etiqueta de marketing do site aplicada às máquinas Infinite LD (Plate Loaded). Não virou modelo no M4.
- **Buckler não tem catálogo em mm/cm consistente no cardio**: bicicletas e elípticos usam "Dimensão:", esteiras usam "Superfície de corrida" e "NW/GW". As esteiras não publicam a metragem total.
- **PRIME M2-1017** (Voador/Dorsal) está classificado como **Cardio** no site — erro de categorização da Buckler. Corrigido para Pin Loaded / musculação.
- **PRIME HS-1010** (Sissy Squat) está sem categoria no site. Classificado como Plate Loaded.
- **HS-1042 a HS-1047** (paralela, power rack, half rack, gaiolas) são marcados como Plate Loaded pelo site, mas foram para **peso livre** no M4, seguindo o padrão usado nas outras marcas.

### Buracos na numeração (produtos que a Buckler não publica no site)
- HS-1002, HS-1019, HS-1024, HS-1026, HS-1041, HS-1046
- M2-1012 · M7PRO-2006 · LD-1017
- FW-2011, FW-2021, FW-2022, FW-2024, FW-2026
- FM-1003, FM-1004, FM-2002

Se o vendedor citar algum desses códigos, o produto existe mas não está no site.

---

## 6. ✅ Limite de 1.000 linhas do Pátio — resolvido em 18/08

O Pátio (`src/lib/tools/patioCatalog.ts`) lia `care_products` numa consulta única, sem paginação. O Supabase corta em **1.000 linhas sem dar erro** — o Pátio simplesmente deixaria de mostrar o fim da lista.

Corrigido: a leitura agora é paginada em blocos de 1.000 via `.range()`, tanto para `care_products` quanto para `proj_equipamentos`. Publicado e **conferido no ar** depois da importação da EvoGear: o Pátio mostra "catálogo inteiro em uma grade — **1.252 modelos**", Buckler 226 e EvoGear 281.

---

## 7. Método usado (para repetir nas próximas marcas)

1. Listar TODAS as URLs de produto por um caminho independente (categorias, sitemap, API) e conferir contra a varredura.
2. Ler cada página com **dois parsers escritos separadamente** e comparar campo a campo.
3. Cruzar com a segunda fonte (PDF do fabricante) por código.
4. Rodar checagem de faixa física em C/L/A.
5. Procurar **fichas técnicas idênticas entre produtos diferentes** — é o erro mais comum dos fabricantes e passa despercebido em conferência manual.
6. Confirmar a ordem dos eixos contra medidas conhecidas do RDP.
7. Depois de gravar: diff banco × fonte e diff banco × site ao vivo.

