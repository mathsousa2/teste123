---
data: 2026-12-09
titulo: Ferramentas — cartões + ficha na ordem dos passos; «cabe sem rolar» restrito ao hub e Ferramentas
estado: no ar (main cfabf102)
resumo: /ferramentas no padrão do hub com os 4 cartões enxutos na ordem da jornada e a ficha marinho do passo apontado (pedaço da constelação cintilando); corrigido o bloco «cabe sem rolar» que prendia /projetos.
area: tela
tipo: decisao, correcao, erro-do-assistente
---

- Decisão do Gustavo (mockup RPjEEFvqNA5Lv31HA1Wz68, várias rodadas): «Cartões + ficha». Ordem `TOOL_JORNADA` (registry): Estudo de ponto → Projetos → Simulador de BTS → Pátio. Título da seção «Do terreno à unidade montada»; subtítulo do topo «Na ordem em que se abre uma unidade.»; título «Ferramentas» segue creme (verde testado e recusado).
- Computador (≥1024): cartão enxuto (sem «Ver detalhes»), «Passo N», fio verde; mouse/foco troca a ficha marinho (cantos 28 px) com ícone, descrição completa e «Abrir …»; clicar no cartão abre a ferramenta. Pedaço da constelação no canto de baixo à direita, «cintilar mais visível» (opacidade do grupo .3, círculo .45→1); parado com reduzir movimento. Ícone escuro (Pátio) com anel creme no marinho.
- Celular/tablet (<1024): sem ficha; cartão enxuto com «Ver detalhes», como antes.
- Rejeitado no caminho: cartão esticado para ocupar espaço (nunca esticar cartão — o vazio se resolve no painel); trocar o cartão pelo dos módulos (o recorte de Ferramentas fica sempre); grade de pontos recortada em círculo; canto reto na ficha.
- 🔴 ERRO MEU em 31d400e4: o bloco «cabe sem rolar» do hub.css valia para todo `.m4h`; `/projetos` (também `.m4h`) ficou presa na altura da janela no computador, sem rolar. Corrigido aqui: o bloco só vale com `.m4h--cabe` (hub e /ferramentas).
- Medido em pasta limpa (cfabf102): tsc 0, vitest 170 arquivos / 2499 testes, build ok, tela-teste 0.
- Reversível: revert de cfabf102 volta a tela anterior (e reintroduz o defeito de /projetos — se reverter, manter a parte do `.m4h--cabe`).
