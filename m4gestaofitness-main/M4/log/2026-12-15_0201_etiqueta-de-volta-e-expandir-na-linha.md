---
data: 2026-12-14
titulo: Trilha vira etiqueta de volta (DS-23) e expandir vai para o grupo de ações de cada tela (DS-24)
estado: no preview (22959c15), fora do main
resumo: aprovado por ele («aprovado») a partir do antes × depois no Figma 160:1104; medido no DOM em Locação, ficha, Equipe e unidade
area: tela
tipo: build
---
- `BotaoExpandir` (MolduraModulo): contexto; a tela o põe no grupo de ações; sem ele, a moldura põe o botão a 40/48. Registro por `registrar` estável (o objeto do contexto muda a cada render — depender dele faria laço).
- `EtiquetaDeVolta` (src/components/legal): «‹ Imóvel» na Locação (volta à unidade), «‹ Locação» na ficha (volta à subcategoria). Trilhas `nav[aria-label=Caminho]` removidas; unidade só na frase do topo.
- Ficha: título subiu para a linha dos botões; a linha de baixo perdeu a unidade repetida.
- Medido (DOM, painel): Locação expandir 41–85 × «+ Adicionar contrato» 41–84; ficha 41–85 × 41–84; Equipe 65–109 × «+ Nova admissão» 64–109; unidade (sem botões) 40/48 pela moldura.
- Pendente (P-14 na pasta de design): ficha com título em CAIXA ALTA e nome repetido na linha de baixo; «extraído por claude-opus-5».
- Build ok; 2795 testes; preview não tinha andado antes do envio. Reversível: ramo/preview.
