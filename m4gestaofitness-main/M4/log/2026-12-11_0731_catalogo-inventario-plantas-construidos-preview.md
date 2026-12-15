---
data: 2026-12-11 07:31 UTC
titulo: Catálogo M4, inventário (empresa e unidade), plantas com áreas e horário com aprovação construídos — 0235–0239 aplicadas, telas mínimas no preview
estado: NÃO no main — ramo configuracoes-nova (2680442d), preview avançado (9304fac0)
resumo: banco primeiro (0235–0239 aplicadas e conferidas) + telas mínimas; suíte 185 arquivos / 2.599 testes (era 2.574, +25); build ok; aguarda «pode publicar»
area: banco
tipo: registro
---

- **Pedido dele (11/12):** «só preciso finalmente construir TUDO isso, depois ajeitamos as telas» — tudo vira campo no banco da M4 e das unidades. Plano e decisões no registro `2026-12-11_0717_catalogo-inventario-plantas-plano-completo.md`.
- **Banco (aplicado pelo MCP, projeto `mfksixaunpfmzbhfwqqq`):**
  - `0235` `m4_unidade_area_formas` (polígonos por andar/mezanino ligados a `m4_unidade_areas`) + `care_machines.area_id`.
  - `0236` `m4_catalogo_marca_categorias` (fabricante, fornecedor, franqueadora, agregador, sistema, banco) + `m4_catalogo_marcas` (19 marcas); `care_products.numero` (identity, 1–1945), `variacoes`, `atributos`; `care_categorias.campos`.
  - `0237` `care_machines.unit_id` deixa de ser obrigatório; colunas `empresa_id`, `m4_unidade_id`, `fornecedor_id`, `compra_*`, `atributos`; check `care_machines_tem_dono`; `m4_inventario_conjuntos` + `m4_inventario_contagens`.
  - `0238` `m4_unidade_horario_versoes.situacao` (pendente/aprovada/recusada) + `primeira_visita_gratis` no agregador da unidade.
  - `0239` `care_products.marca_id` (0 nulos), `sector` deixa de ser obrigatório.
  - Toda tabela nova com RLS e leitura só `has_role admin`; escrita só por server fn com service role depois de `exigirAdmin`. **Nenhum dado de unidade gravado** (peças/quantidades/valores), só estrutura e cadastro de marcas.
- **Código:**
  - `src/lib/m4/inventario.ts` (puro: árvore de categorias, controle herdado, endereço do QR `/<rede>/<unidade>/inventario/...` ou `/m4/inventario/...`, próximo número, contagem) e `inventario.functions.ts` (lerCatalogo, lerItemDoCatalogo, salvarItemDoCatalogo, salvarMarcaDoCatalogo, lerInventario, salvarPeca, salvarConjunto, contarConjunto, tirarConjunto).
  - `src/lib/m4/plantas.ts` + `plantas.functions.ts` (formas, «Localizar equipamentos pela planta» só preenche quem está sem área).
  - Telas: `CatalogoM4.tsx` (Configurações › Catálogo: itens com ficha «crachá» **sem QR** + «Na rede», marcas com várias categorias), `PlantasUnidade.tsx` e `InventarioM4.tsx` (ficha da unidade: Áreas › Plantas › Inventário › Franquia), inventário da M4 dentro de Empresa (a M4 não é unidade).
  - Horário: o que o gerente propõe fica pendente; só vale depois de «Aprovar» (`decidirHorario`). O admin grava já aprovado.
  - **Contagem:** a quantidade de um conjunto só muda por contagem; o histórico fica; se não bate e há unidade, abre apontamento em `m4_apontamentos` (módulo zelo). Tirar do inventário = `ativo=false`, nunca apagar.
- **Medição:** `tsc` limpo; `vitest` 185 arquivos / **2.599** testes (era 2.574 + 25 novos); `bun run build` ok; `routeTree` fora do commit (0 `tela-teste`); porteira 0 bloqueio.
- **Reversibilidade:** colunas e tabelas novas são aditivas; `unit_id` e `sector` só perderam o NOT NULL (voltar exige que nenhum nulo tenha sido gravado). Nada apagado.
- ⏳ **Não feito:** modelo 3D (.glb) por andar (precisa de storage); visões do gerente e do técnico (dependem dos cargos, pausados); campos de descarga/acionamento das cabines; puxar a planta de imóveis sem mapa no Zelo.
- ⚠️ **Erro meu nesta leva:** a primeira versão de «Acrescentar» criava variações genéricas por botão («Variação 1»); corrigido antes do commit para usar as variações do item no catálogo (ex.: pesos do halter). Os erros anteriores (QR no crachá, «M4 · Sede» como unidade, Buckler perguntado de novo) estão no registro das 07:17.
- **Telas são mínimas de propósito** — aparência a ajustar depois, como ele pediu.
