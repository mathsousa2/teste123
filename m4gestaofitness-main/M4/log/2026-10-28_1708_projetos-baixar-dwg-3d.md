---
data: 2026-10-28 17:08 UTC
titulo: Projetos — Baixar → DWG (modelo 3D em DXF que o AutoCAD salva como .dwg), em todos os projetos com o botão
estado: NO AR, main 14ba009c + 2da502cf
resumo: novo formato DWG no menu Baixar; malhas POLYFACE por pavimento, máquinas em caixa; conferido no ODA e no bundle de produção
area: projetos
tipo: registro
---

- **O pedido** — o Gustavo perguntou «tem como colocar modelo 3d em DWG?» e depois disse «Pode colocar o dwg em merces e publicar depois que publicar pode incluir em todos outros projetos».
- **A decisão e o argumento** — o navegador não escreve DWG: o formato é fechado e só a biblioteca paga da ODA ou a LibreDWG (que grava mal) escrevem. Por isso o botão «DWG» gera um **DXF R12 3D**, que o AutoCAD abre e um «Salvar como» grava como .dwg. O arquivo baixa como `<Projeto> 3D.dxf`. Reversível: é só tirar a linha `k: "dwg"` dos menus.
- **Como é feito** — `src/lib/projetos/dxf3d.ts` (`modeloDxf3d`):
  - cada peça vira uma malha POLYFACE com os vértices soldados;
  - a aresta entre dois triângulos do mesmo plano sai escondida (índice negativo), para a parede não aparecer riscada na diagonal;
  - uma peça com mais de 32 000 faces é partida em pedaços;
  - camada = pavimento + tipo, só em ASCII (`TERREO_PAREDE`);
  - cor = a ACI mais próxima (o 7 é evitado); metros, z para cima.
- **A leitura da cena** — as peças vêm da mesma leitura que o IFC faz: `pecasDaCena`, extraída de `cenaParaIfc` em `src/components/projetos/exportarIfc.ts`. As máquinas saem em caixa, com o nome do modelo escrito em cima (camada `…_MAQUINAS_NOMES`). A «Comunicação visual» (letreiros com textura) fica fora.
- **Ajuste no OBJ** — a dica do OBJ deixou de prometer AutoCAD: o AutoCAD não importa OBJ sem plugin. A dica agora é «Blender, Revit, SketchUp».
- **Onde está** — `MercesTela` (rotas merces2 e mercespharma), `MercesSubsoloTela` (/projetos/merces), `JabaquaraTela`, `SantanaTela` (inclui santana-terreno) e `VilaPrudenteTela` (todas as variantes). ⚠️ A Petrópolis (/projetos/shopping) **não tem** o menu Baixar, então ficou sem DWG.
- **⚠️ Erro meu** — o primeiro commit (14ba009c, «na Mercês») pôs o DWG na `MercesTela`. A /projetos/merces, a tela do print do Gustavo, é a `MercesSubsoloTela`. Eu supus a tela pelo nome do componente em vez de abrir `src/routes/projetos.merces.tsx`. O segundo commit (2da502cf) cobriu as duas. **Lição:** antes de mexer na «tela X», ler a rota que serve a URL.
- **⭐ Medições**
  - Testes: `dxf3d.test.ts` tem 7 testes. A suíte foi de 136/2051 para **137 arquivos / 2058 testes**, todos passando. `tsc` sem erro fora das `tela-teste-*`.
  - ODA File Converter: amostra com 5 paredes + nó toroidal, DXF → DWG (ACAD2018) → DXF. Voltaram as 6 POLYFACE (19 300 VERTEX), com as camadas e os índices negativos preservados.
  - `git archive 2da502cf` construído em pasta limpa: `vite build` sem erro, com «DWG» nos chunks das 5 telas.
  - Produção: `projetos.merces-gyedg_hU.js` e `MercesTela-DtvLrmox.js` contêm o DWG. Os hashes da Vercel diferem dos do build local.
- **⚠️ Não conferido** — o download real na tela (clicar em Baixar → DWG com a cena verdadeira) e a abertura no AutoCAD. O tamanho do arquivo com a Mercês inteira não foi medido. O conector da Vercel deu 403 em `list_deployments`.
- **Pendência** — Petrópolis sem botão Baixar, se ele quiser.
