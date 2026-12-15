---
data: 2026-10-07 20:51 UTC
titulo: Jabaquara — formato do terreno conferido contra as cotas escritas no levantamento; divisa com a ofertada é reta (31,47 m), o dente de 0,82 m saiu
estado: NÃO no main nem no GitHub — ramo local projetos-jabaquara, aguardando a aprovação do Gustavo no localhost
resumo: sobreposição do contorno no desenho + leitura dos rótulos R= do topógrafo: testada 33,82, divisa ofertada 31,47 (estava 30,61 + dente de 0,82), fundos 8,61 / 7,6 / 6,76 + 6,53, córrego 49,26; azimutes a ~0,5°; terreno 1.414,23 m² (quadro 1.414,53), ofertada 687,08 (687,26)
area: projetos
tipo: registro
---

- **Pergunta do Gustavo (07/10)**: «certeza que está certo esse formato do terreno?» (antes, mandou de novo o PDF do levantamento — sha256 idêntico ao do WhatsApp já usado).
- **Conferência 1 — sobreposição**: o contorno do modelo desenhado em cima de todas as camadas do PDF cai sobre as linhas da remanescente (laranja), da ofertada (azul) e da margem do córrego.
- **Conferência 2 — rótulos do topógrafo** (o texto do PDF é traço; lido ampliando o desenho): R=33,82 m na Marapés (modelo 33,81); **R=31,47 m** AZ 113°25'41" na divisa com a ofertada (**modelo 30,61** — ver abaixo); fundos R=8,61 AZ 190°06'54" (8,62), AZ 198°12'01" (7,64; o valor não deu para ler), R=6,76 AZ 204°37'09" e R=6,53 AZ 203°25'41" (somam 13,29; no modelo um segmento de 13,28); córrego R=49,26 m (polilinha ~49,2) e E=46,40 m (o mesmo número da matrícula); E=61,30 na Marapés (matrícula). Azimutes do modelo batem a ≤0,5°.
- **Defeito achado e corrigido**: o tracejado azul da ofertada tem um dente de 0,82 m junto à rua, e eu o copiei como vértice (34,15; 0,79). A reta da divisa, prolongada, chega à Marapés exatamente no fim da testada laranja e mede 31,471 m — o rótulo diz 31,47. O dente saiu do LOTE e da OFERTADA (efeito de área ~0,2 m²). A quina da frente direita da laje ficava a 2,992 m dessa divisa: passou de x 33,28 para 33,27 (3,001 m).
- **Teste novo** trava o contorno nas medidas R= a 5 cm (córrego a 10 cm). Suíte: 112 arquivos, 1.635 testes passando; tsc limpo; tela-teste = 0.
- **O que continua sem conferência possível por este PDF**: se a divisa legal do lado do córrego é a margem (como o quadro de 1.414,53 indica) ou a linha da escritura (matrícula, 1.364) — e a faixa não edificável do córrego.
- **Reversibilidade**: ramo local, nada publicado; `git revert` deste commit.
