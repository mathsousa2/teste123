---
data: 2026-10-06 19:53 UTC
titulo: Mercês e Mercês Pharma — térreo livre de 4,00 para 5,00 m; andares sobem 1,00 m juntos, altura total 15,60
estado: NÃO no main — ramo projetos-merces (dcef5dff), aguardando PR
resumo: nas duas versões do Mercês o fundo da laje da academia vai a +5,00 (era +4,00); 1º andar +5,50, 2º +10,00, cobertura +14,50, platibanda +15,60; pé-direito dos andares igual; gabarito 28 m segue folgado
area: projetos
tipo: registro
---

- **Pedido do Gustavo (06/10)**: «aumentamos a altura do térreo em 1,00 m, passando de 4,00 m para 5,00 m até a parte inferior da laje da academia. Para isso, elevamos os dois pavimentos da academia juntos, mantendo o pé-direito interno original de cada andar. em ambos projetos merces».
- **Feito** em `src/components/projetos/merces/cena.ts` com uma constante `DZ = 1,0` somada a toda altura acima do piso do térreo: pilares (até +5,00), paredes, vidros e bandas da recepção e da farmácia, chapas sobre as lojas, volume de um andar da farmácia (laje +5,30, platibanda +5,75), letreiros laterais, lajes e vidros dos dois andares, cobertura, platibanda, telhado, calhas e as cotas de altura. Totem (7,00) e portal B (5,30) ficam como estavam — são peças soltas na frente, não dependem do térreo.
- **Textos** em `src/lib/projetos/merces.ts`: Térreo 5,50 piso a piso / livre 5,00 («era 4,00»); 1º andar piso +5,50 livre 4,00; 2º andar piso +10,00 livre 4,50; farmácia 5,75; cobertura +14,50; total 15,60 m (gabarito 28). Números: piso a piso 5,50 / 4,50 / 4,50; livre 5,00 / 4,00 / 4,50.
- ⚠️ **Escolha minha**: com o térreo mais alto, o vidro da recepção e da farmácia também sobe 1,00 m (a banda acima do vidro mantém a altura). Se o Gustavo preferir vidro na altura antiga e banda mais alta, é uma linha.
- **A Vila Prudente não muda**: a cena dela é outro arquivo.
- **Medido**: suíte 111 arquivos, 1.624 testes (+1, alturas nas duas versões); `tsc` limpo; vista frontal das duas páginas com a cota «térreo 5,50 · livre 5,00» e «15,60 m total».
- **Reversibilidade**: porta — `DZ = 0` volta ao anterior; commit no ramo.
