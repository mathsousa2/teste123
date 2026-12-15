---
data: 2026-10-19 16:40 UTC
titulo: M4 Layout — gaveta de máquinas no molde do Pátio (catálogo inteiro, caixa para quem não tem 3D)
estado: PREVIEW (ramo projetos-layout-teste 24de6dc9) — aguarda «pode publicar»
resumo: o «Adicionar máquina» do editor de layout dos projetos virou uma gaveta por cima da cena com o catálogo inteiro do Pátio (1.257 do Care + próprios), navegação Marca → Linha → modelos, filtros do Pátio, cards com foto, selo 3D/Caixa, pegada em escala e contagem no layout; quem tem medida e não tem 3D entra como caixa; colocar segue o cursor (Shift+clique repete); «Trocar modelo» usa a mesma gaveta
area: projetos
tipo: registro
---

- **Pedido:** «precisamos de um modelo de adicionar máquinas parecido com o pátio… ao clicar em marcas abre algo parecido com o pátio e suas funções de filtros/ver tudo/linhas» → propus a gaveta + 8 acréscimos; «pode aplicar… refinar os cards e botões… casar com a identidade de /projetos/».
- **Medido no banco (19/10):** `care_products` 1.257 · com medida 954 · com 3D 114 · `proj_equipamentos` 0. Antes, o editor só via os 114 com 3D (busca do painel) e os 12 «Do teste».
- **Novo** `src/components/projetos/layout/CatalogoLayout.tsx`: gaveta à esquerda da cena (600 px; no celular, a largura toda), cabeçalho com Térreo/Mezanino, busca, trilha Marcas › marca › linha, «Neste layout», «Usados há pouco» (localStorage `m4-layout:recentes`), «Equipamento próprio» (diálogo do Pátio), Ver tudo e marcas com «N em 3D». Filtros = os do Pátio (`Faixa` agora exportada de PatioEditor) + «Só com medida» (ligado) / «Só com 3D». Card: foto (EquipFoto/PatioFotosProvider), selo 3D ou Caixa, pegada vista de cima em escala única (3 m = 44 px, grade de 50 cm), medida, «N no térreo · N no mezanino». Sem medida: desligado, «Sem medida» em âmbar.
- **Caixa:** `modeloCaixa` em `layoutMaquinas.ts` (arquivo vazio; altura pelo setor: cardio 1,6 · peso livre 1,0 · resto 1,5; esteira pelo nome). `cena.ts` desenha `caixaDoModelo` (cinza com arestas). Chaves `care:<id>` (iguais às do 3D) e `own:<id>`; `doCatalogo` redesenha o layout quando o catálogo chega.
- **Colocar:** `layout.posicionar(k, piso)` reaproveita o carimbo do colar: contorno amarelo segue o cursor, clique fixa, Shift+clique fixa e continua (vale também para o colar), Esc cancela. Antes «adicionar» jogava a máquina em x 15 no meio do piso.
- **Trocar modelo:** botão na seleção abre a gaveta em modo trocar (substituir mantém lugar e giro). Saiu o seletor «Substituir modelo por…».
- **Conferido:** tsc limpo; suíte 136 arquivos / 2.045 testes (era 2.041, +4 de `modeloCaixa`/`doCatalogo`). Tela: andaime `tela-teste-gaveta` (apagado) em 1440 e 390 px; e a Mercês real como convidado no vite local com um modelo-caixa TEMPORÁRIO (desfeito antes do commit): 18 → 19 com clique, 18 → 21 com Shift, Shift, clique; contorno visível; fora do piso avisado.
- **Não conferido:** a gaveta logado com o catálogo real (o convidado não lê o banco) — fica para o Gustavo no preview.
- **Reversível:** tudo em código; nenhuma migration nem dado.
