---
data: 2026-10-17 19:33 UTC
titulo: Croqui — botão «Baixar PDF» que monta o A3 na própria página (no iPhone o «Imprimir» cortava e pulava páginas)
estado: NÃO no main — ramo projetos-croqui-pdf (do main d5c4a50d); no preview fixo
area: projetos
tipo: registro
---

- **Gustavo (17/10)** — «quando eu baixo o croqui pelo iPhone buga/corta/pula páginas».
- **Causa provável** — o croqui só tinha «Imprimir»: o PDF saía do diálogo de impressão do navegador. O `@media print` pede A3 deitado e fixa a folha em 404 × 280 mm; o Safari do iPhone ignora o `@page size` e imprime em A4 em pé, então a folha não cabe e quebra/corta. ⚠️ Não reproduzido num iPhone — deduzido do comportamento conhecido do Safari.
- **Correção** — `src/components/projetos/croqui/pdf.ts` (`baixarPdfCroqui`) monta o PDF com o jsPDF (já no repo, usado no Care): cada `.croqui-folha` vira uma página A3 deitada; o SVG da folha é rasterizado (2.600 px de largura, JPEG) e encaixado sem deformar à esquerda; à direita, título, subtítulo, tabelas (rótulo / valor / nota, com quebra) e o carimbo, lidos do DOM; o que não cabe na coluna termina com «(continua na tela do croqui)». Caracteres fora do WinAnsi (−, ≈, ▽, ⚠️) são trocados/retirados. Download por blob + `<a download>` (no iPhone abre a prévia → Compartilhar → Salvar em Arquivos).
- **Botões** — `AcoesCroqui` em `pecas.tsx`: «Baixar PDF» + «Imprimir», nas duas páginas (genérica e Mercês).
- **Conferido** — Chrome headless controlado por CDP: clique em «Baixar PDF», arquivo baixado e renderizado página a página com PDFKit: Jabaquara 3 páginas, Mercês 6, todas A3 deitado (1190,55 × 841,89 pt), sem corte. O corte da Mercês mostrava um retângulo da cor do papel sobre a rampa (a escavação é pintada com PAPEL e o fundo do PDF era branco) → o fundo do desenho no PDF é PAPEL.
- **Testes** — 133 / 2.013 (sem teste novo: depende de canvas/DOM).
- **Linhas vazias (17/10, print do iPhone)** — «Divisa esquerda e fundos» e «Linha tracejada» saíam em branco: o valor é vazio e a informação está na nota, que a implantação esconde. `Tabela` agora põe a nota no lugar do valor quando ele é vazio e as notas estão escondidas.
- **Testado no iPhone dele** — o PDF abriu com as 3 páginas inteiras (print das 16h37).
- **Compartilhar no celular (17/10)** — no iPhone o «Baixar PDF» abria a prévia e só salvava pelo ícone de compartilhar (normal no Safari). Agora, em tela de toque com `navigator.canShare` de arquivo, o PDF pronto vira «Compartilhar PDF» e o toque abre o menu do sistema (Salvar em Arquivos, WhatsApp). Dois toques porque o iPhone só abre o menu logo depois de um toque e o PDF leva segundos. Recusa que não seja fechar o menu cai no download. Conferido com toque emulado (CDP): `pointer: coarse` e o botão troca; o menu do iPhone em si não testado daqui.
- **Publicado** com «pode ser, pode fazer isso e publicar».
